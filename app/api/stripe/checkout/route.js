import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { stripe } from '@/lib/stripe';
import { PLAN_SCOPE, PRICE_LOOKUP_KEYS, FOUNDING_PROMO_CODES } from '@/lib/plans';
import { horquilla as horquillaDe, lookupVigilancia } from '@/lib/precios';
import { plazasFundadorLibres } from '@/lib/fundadores';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://govtalent.app';

/**
 * POST /api/stripe/checkout
 * body: {
 *   plan: 'vigilancia' | 'directorio' | 'pro' | 'recruiter' | 'teams',
 *   horquilla?: 'individual' | 'h3' | 'h6' | 'h10' | 'h15'  // vigilancia
 *   pago?: 'mensual' | 'anual'  // vigilancia
 *   organizationId?: string,
 *   founding?: boolean      // aplica el descuento de fundador de ese plan
 * }
 *
 * Devuelve { url } con la sesión de Checkout. Toda la validación de acceso
 * ocurre AQUÍ, antes de cobrar: el webhook no vuelve a comprobar nada, porque
 * rechazar un pago ya cobrado deja al cliente sin servicio y con cargo hecho.
 */
export async function POST(request) {
  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const plan = body.plan;
  const organizationId = body.organizationId || null;
  const founding = body.founding === true;
  const scope = PLAN_SCOPE[plan];

  // Vigilancia: un precio fijo por horquilla y forma de pago
  // (lib/precios.js). El precio fundador lo decide el servidor: se aplica
  // en las horquillas de equipo mientras queden plazas, nunca porque lo
  // pida el navegador.
  let cantidad = 1;
  let lookupKey = PRICE_LOOKUP_KEYS[plan];
  let banda = null;
  let precioFundador = false;
  if (plan === 'vigilancia') {
    banda = horquillaDe(body.horquilla);
    if (!banda) {
      return NextResponse.json({ error: 'Elige cuántas personas lo vais a usar' }, { status: 400 });
    }
    const esAnual = body.pago !== 'mensual';
    if (banda.fundador) {
      precioFundador = (await plazasFundadorLibres(createAdminClient())) > 0;
    }
    lookupKey = lookupVigilancia(banda, { anual: esAnual, fundador: precioFundador });
  }

  if (!scope) {
    return NextResponse.json({ error: 'Plan no válido' }, { status: 400 });
  }

  const admin = createAdminClient();

  // El precio se resuelve por lookup_key, nunca por price_id fijo en el código:
  // así puedes subir precios en Stripe sin tocar ni desplegar nada.
  const prices = await stripe.prices.list({
    lookup_keys: [lookupKey],
    active: true,
    limit: 1,
  });
  const price = prices.data[0];
  if (!price) {
    console.error(`No hay precio activo con lookup_key "${lookupKey}" en Stripe`);
    return NextResponse.json(
      {
        error:
          'La contratación online de este plan estará disponible en unos días. Escríbenos a hola@govtalent.app y te damos de alta.',
      },
      { status: 503 }
    );
  }

  // --- Descuento de fundador -----------------------------------------------
  // El código nunca viene del cliente: lo decide el servidor a partir del plan.
  let promotionCodeId = null;
  if (founding) {
    const codigo = FOUNDING_PROMO_CODES[plan];
    if (!codigo) {
      return NextResponse.json(
        { error: 'Este plan no tiene oferta de fundador' },
        { status: 400 }
      );
    }

    const promos = await stripe.promotionCodes.list({
      code: codigo,
      active: true,
      limit: 1,
    });
    const promo = promos.data[0];

    // Si el código se agotó o caducó, no seguimos en silencio a precio
    // completo: el cliente pulsó un botón que anunciaba otro importe.
    if (!promo) {
      return NextResponse.json(
        { error: 'La oferta de fundador ya no está disponible' },
        { status: 409 }
      );
    }
    promotionCodeId = promo.id;
  }

  let customerId = null;
  let metadata = null;
  let clientReferenceId = null;

  if (scope === 'user') {
    const { data: profile } = await admin
      .from('users')
      .select('id, email, first_name, last_name, plan, plan_status, stripe_customer_id, directorio_status')
      .eq('id', authData.user.id)
      .single();

    if (!profile) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }
    // El Directorio va en su propia suscripción: tener Vigilancia no impide
    // contratarlo, ni al revés.
    // Basic y Professional van en esa misma suscripción (sql/156).
    if (['directorio', 'basic', 'professional'].includes(plan)) {
      if (['active', 'past_due'].includes(profile.directorio_status)) {
        return NextResponse.json(
          { error: 'Ya tienes un plan activo. Para cambiarlo, escríbenos a hola@govtalent.app.' },
          { status: 409 }
        );
      }
    } else if (profile.plan === 'pro' && profile.plan_status === 'active') {
      return NextResponse.json(
        {
          error:
            'Ya tienes una suscripción activa. Para cambiar de horquilla, escríbenos a hola@govtalent.app.',
        },
        { status: 409 }
      );
    }

    customerId = profile.stripe_customer_id;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: profile.email,
        name: `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || undefined,
        metadata: { supabase_user_id: profile.id },
      });
      customerId = customer.id;
      await admin
        .from('users')
        .update({ stripe_customer_id: customerId })
        .eq('id', profile.id);
    }

    clientReferenceId = profile.id;
    metadata = { scope: 'user', plan_key: plan, user_id: profile.id };
    if (plan === 'vigilancia') {
      metadata.horquilla = banda.id;
      metadata.usuarios = String(banda.usuarios);
      if (precioFundador) metadata.fundador = '1';
    }
  } else {
    if (!organizationId) {
      return NextResponse.json(
        { error: 'Falta la organización' },
        { status: 400 }
      );
    }

    // .limit(1) obligatorio: sin él, maybeSingle() falla en silencio para
    // usuarios que pertenecen a más de una organización.
    const { data: membership } = await admin
      .from('organization_members')
      .select('role')
      .eq('organization_id', organizationId)
      .eq('user_id', authData.user.id)
      .limit(1)
      .maybeSingle();

    if (!membership || membership.role !== 'admin') {
      return NextResponse.json(
        { error: 'Solo un administrador de la organización puede contratar un plan' },
        { status: 403 }
      );
    }

    const { data: org } = await admin
      .from('organizations')
      .select('id, name, claimed, verified, plan, plan_status, contact_email, stripe_customer_id')
      .eq('id', organizationId)
      .single();

    if (!org) {
      return NextResponse.json({ error: 'Organización no encontrada' }, { status: 404 });
    }

    // Una ficha de directorio sin reclamar ni verificar no puede contratar.
    // La base de datos también lo impide con un CHECK, pero cortamos aquí para
    // no llegar siquiera a cobrar.
    if (!org.claimed || !org.verified) {
      return NextResponse.json(
        {
          error:
            'La organización debe estar reclamada y verificada antes de contratar un plan',
        },
        { status: 403 }
      );
    }

    if (org.plan !== 'free' && org.plan_status === 'active') {
      return NextResponse.json(
        { error: 'La organización ya tiene un plan activo' },
        { status: 409 }
      );
    }

    customerId = org.stripe_customer_id;
    if (!customerId) {
      const customer = await stripe.customers.create({
        name: org.name,
        email: org.contact_email || authData.user.email,
        metadata: { supabase_organization_id: org.id },
      });
      customerId = customer.id;
      await admin
        .from('organizations')
        .update({ stripe_customer_id: customerId })
        .eq('id', org.id);
    }

    clientReferenceId = org.id;
    metadata = {
      scope: 'org',
      plan_key: plan,
      organization_id: org.id,
      user_id: authData.user.id,
    };
  }

  const parametros = {
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price: price.id, quantity: cantidad }],
    // Stripe Tax: 21% en España, inversión del sujeto pasivo con NIF-IVA
    // válido en VIES, y tipo del país del cliente para particulares de la UE.
    automatic_tax: { enabled: true },
    tax_id_collection: { enabled: true },
    billing_address_collection: 'required',
    customer_update: { address: 'auto', name: 'auto' },
    // Casilla obligatoria de aceptación de las condiciones de contratación.
    // La URL se configura en el Dashboard, en Ajustes -> Datos públicos: si
    // falta allí, Stripe rechaza la creación de la sesión.
    consent_collection: { terms_of_service: 'required' },
    client_reference_id: clientReferenceId,
    metadata,
    // Los mismos metadatos en la suscripción: son los que lee el webhook en
    // los eventos posteriores (renovaciones, impagos, cancelaciones).
    subscription_data: { metadata },
    success_url: `${APP_URL}/suscripcion/gracias?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${APP_URL}/precios`,
  };

  // `discounts` y `allow_promotion_codes` son mutuamente excluyentes. Con el
  // descuento de fundador el cliente ve ya el precio rebajado y no tiene que
  // teclear nada; sin él, dejamos el campo de código abierto.
  if (promotionCodeId) {
    parametros.discounts = [{ promotion_code: promotionCodeId }];
  } else {
    parametros.allow_promotion_codes = true;
  }

  let session;
  try {
    session = await stripe.checkout.sessions.create(parametros);
  } catch (err) {
    console.error('Error creando la sesión de Checkout:', err.message);
    return NextResponse.json(
      { error: 'No hemos podido iniciar el pago. Inténtalo de nuevo.' },
      { status: 502 }
    );
  }

  return NextResponse.json({ url: session.url });
}
