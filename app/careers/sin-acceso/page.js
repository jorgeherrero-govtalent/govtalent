import { exigir } from '../_lib/servidor';
import { Lockup } from '../_components/Cabecera';

export default async function SinAcceso() {
  const ctx = await exigir('ninguno');
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="apc-tech">
        <div className="apc-wrap"><div className="apc-cab-fila"><Lockup /></div></div>
      </header>
      <main className="apc-wrap" style={{ padding: '64px 32px', maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <span className="apc-lab">AP Careers</span>
        <h1 style={{ fontSize: 28 }}>Tu correo no está en la lista de AP institute</h1>
        <p className="apc-light" style={{ fontSize: 15, lineHeight: 1.6 }}>
          Has entrado como {ctx.email}. AP Careers es solo para alumni y alumnos de AP institute y para las empresas que
          colaboran en sus ofertas. Si crees que es un error, escribe a AP institute para que añadan tu correo.
        </p>
        <a href={`${ctx.base}/salir`} className="apc-btn-sec" style={{ alignSelf: 'flex-start' }}>Cerrar sesión</a>
      </main>
    </div>
  );
}
