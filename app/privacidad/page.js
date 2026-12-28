import LegalPageShell from '@/components/LegalPageShell';

export const metadata = {
  title: 'Política de privacidad | GovTalent',
  description: 'Cómo trata GovTalent los datos personales de usuarios, visitantes y personas incluidas en el Directorio, y cómo ejercer los derechos.',
};

export default function PrivacidadPage() {
  return (
    <LegalPageShell title="Política de privacidad">
      <p style={updatedTop}>Última actualización: 28 de diciembre de 2026.</p>
      <h3>Información del responsable</h3>
      <p>Esta Política de Privacidad explica cómo GovTalent trata los datos personales de quienes visitan o utilizan la Plataforma, así como los de las personas cuya información profesional o institucional se incorpora al Directorio o se obtiene mediante las funcionalidades de búsqueda, enriquecimiento y verificación de contactos.</p>
      <table style={tableStyle}>
        <tbody>
          <tr><td style={tdLabel}>Responsable del tratamiento</td><td style={tdVal}>Jorge Rafael Herrero Vidal, actuando bajo el nombre comercial GovTalent</td></tr>
          <tr><td style={tdLabel}>NIF</td><td style={tdVal}>20455625T</td></tr>
          <tr><td style={tdLabel}>Domicilio profesional</td><td style={tdVal}>Calle de Hermosilla, 48, 28001 Madrid</td></tr>
          <tr><td style={tdLabel}>Correo electrónico</td><td style={tdVal}><a href="mailto:hola@govtalent.app" style={aLink}>hola@govtalent.app</a></td></tr>
          <tr><td style={tdLabel}>Sitio web</td><td style={tdVal}>govtalent.app</td></tr>
        </tbody>
      </table>
      <p>En adelante, el responsable será denominado «GovTalent».</p>
      <p>El tratamiento de datos personales se rige por el Reglamento (UE) 2016/679, General de Protección de Datos (RGPD), la Ley Orgánica 3/2018, de Protección de Datos Personales y garantía de los derechos digitales (LOPDGDD), y las demás normas aplicables.</p>
      <h3>1. Ámbito de aplicación y responsabilidades</h3>
      <p>GovTalent es una plataforma de información e inteligencia institucional orientada a profesionales y equipos de asuntos públicos, relaciones institucionales, comunicación corporativa, análisis regulatorio y desarrollo de negocio con el sector público (B2G).</p>
      <p>Esta Política de Privacidad resulta aplicable al sitio web, las áreas privadas, el Directorio, las herramientas de inteligencia artificial, búsqueda y verificación de contactos, seguimiento normativo e institucional, listas y espacios de trabajo, conectores, extensiones de navegador y demás servicios asociados (en adelante, la «Plataforma»).</p>
      <p>Se aplica tanto a los Usuarios de la Plataforma como a las personas físicas cuyos datos profesionales o institucionales se traten aunque no dispongan de una cuenta en GovTalent.</p>
      <p>GovTalent actúa como responsable del tratamiento cuando determina las finalidades y los medios del tratamiento, entre otros, en la gestión de sus cuentas, suscripciones, seguridad, Directorio general y actividades propias de búsqueda, identificación, enriquecimiento, verificación y actualización de información profesional.</p>
      <p>Cuando GovTalent trate datos exclusivamente por cuenta y siguiendo las instrucciones documentadas de un Cliente, por ejemplo, al almacenar información de terceros en espacios de trabajo privados, actuará como encargado del tratamiento en los términos del artículo 28 del RGPD.</p>
      <p>El Cliente actuará como responsable independiente respecto de los tratamientos cuyos fines y medios determine, incluidos los que realice al consultar, utilizar, compartir, exportar o incorporar datos del Directorio a sus propios sistemas. Esta distribución de funciones no exime a GovTalent de las obligaciones que le correspondan como responsable o encargado.</p>
      <h3>2. Datos personales que se tratan</h3>
      <h4 style={sub}>2.1. Visitantes de la Plataforma</h4>
      <p>Al acceder a la Plataforma pueden tratarse:</p>
      <ul>
        <li>Dirección IP, información del dispositivo, navegador y sistema operativo.</li>
        <li>Fecha, hora, página de procedencia y registros técnicos de acceso.</li>
        <li>Identificadores de sesión y preferencias técnicas o de privacidad.</li>
        <li>Información necesaria para mantener la seguridad, continuidad y funcionamiento del servicio.</li>
      </ul>
      <p>Las páginas públicas pueden ser indexadas por buscadores. GovTalent puede utilizar Google Search Console para conocer el rendimiento agregado del sitio en los resultados de búsqueda. El uso de esta herramienta no implica por sí mismo la instalación de cookies analíticas en el dispositivo del visitante.</p>
      <h4 style={sub}>2.2. Usuarios registrados y equipos</h4>
      <p>En el registro y utilización de la Plataforma pueden tratarse:</p>
      <ul>
        <li>Nombre y apellidos, correo electrónico y datos de autenticación.</li>
        <li>Fotografía de cuenta, cargo, organización y otros datos profesionales facilitados por el Usuario, cuando proceda.</li>
        <li>Preferencias, configuración de cuenta y comunicaciones.</li>
        <li>Identificadores de usuario, accesos, actividad, permisos, roles y pertenencia a equipos.</li>
        <li>Consultas, filtros de búsqueda, instrucciones facilitadas a las herramientas de IA, agentes de monitorización, listas, tareas y proyectos.</li>
        <li>Historial de acciones, utilización de créditos y funcionalidades contratadas.</li>
        <li>Información técnica relacionada con la seguridad, soporte y funcionamiento de la cuenta.</li>
      </ul>
      <p>En las cuentas de equipo pueden tratarse también datos de representantes, administradores, empleados o colaboradores autorizados, así como sus invitaciones, asignaciones y permisos.</p>
      <p>Los datos de registro y autenticación que sean necesarios para prestar el servicio tendrán carácter obligatorio. Su ausencia podrá impedir la creación de la cuenta o el acceso a determinadas funcionalidades. La información adicional no indispensable será voluntaria, salvo que se indique lo contrario al solicitarla.</p>
      <h4 style={sub}>2.3. Suscripciones, pagos y facturación</h4>
      <p>Para tramitar la contratación de servicios, suscripciones o créditos podrán tratarse:</p>
      <ul>
        <li>Datos identificativos del Cliente o de su representante.</li>
        <li>Datos de contacto y facturación, NIF o identificador fiscal y domicilio fiscal.</li>
        <li>Plan, créditos, importes, moneda, estado de los pagos y renovaciones.</li>
        <li>Identificadores de operaciones, facturas, suscripciones y documentación contable.</li>
      </ul>
      <p>La gestión de pagos electrónicos se realiza mediante Stripe. GovTalent no almacena los números completos de las tarjetas de pago ni sus códigos de seguridad; estos datos son tratados directamente por el proveedor de pagos cuando corresponda.</p>
      <p>La aportación de los datos necesarios para la contratación y facturación es obligatoria para formalizar el pago de los servicios correspondientes.</p>
      <h4 style={sub}>2.4. Consultas, demostraciones y soporte</h4>
      <p>Cuando una persona contacta con GovTalent, solicita información, una demostración, formación o asistencia, se podrán tratar sus datos de identificación y contacto, cargo y organización, motivo de la solicitud, contenido de las comunicaciones, documentación que aporte y registros necesarios para su atención y seguimiento.</p>
      <h4 style={sub}>2.5. Datos incorporados a listas, tareas y espacios de trabajo</h4>
      <p>Los Usuarios pueden guardar información sobre interlocutores, contactos, entidades, proyectos y tareas, crear listas, compartirlas con miembros autorizados de su equipo, introducir notas y otros contenidos o configurar avisos relacionados con su actividad.</p>
      <p>Cuando estas funciones estén disponibles, GovTalent tratará los datos que sean necesarios para su prestación y para mantener los permisos, el historial y la configuración correspondiente. La información privada de una organización se gestionará de acuerdo con los permisos habilitados en su espacio de trabajo.</p>
      <p>El Usuario deberá evitar incorporar datos personales innecesarios, información confidencial que no esté autorizado a utilizar o categorías especiales de datos sin que concurran los requisitos legales para su tratamiento.</p>
      <h3>3. Directorio, información profesional y datos de terceros</h3>
      <p>GovTalent elabora y mantiene un Directorio de instituciones, organismos, organizaciones, cargos públicos y otros interlocutores profesionales, principalmente en España y la Unión Europea. Su finalidad es facilitar la comprensión de las estructuras institucionales, la identificación de responsables y la localización de vías de contacto vinculadas a la función profesional.</p>
      <h4 style={sub}>3.1. Categorías de datos del Directorio</h4>
      <p>Según la información disponible y pertinente para cada registro, podrán tratarse:</p>
      <ul>
        <li>Nombre y apellidos.</li>
        <li>Cargo, puesto, función o responsabilidad institucional o profesional.</li>
        <li>Institución, organización, departamento, unidad, ámbito territorial o sectorial y relaciones organizativas.</li>
        <li>Fecha de nombramiento, vigencia de un cargo, trayectoria, formación o biografía profesional, cuando resulte relevante y lícito.</li>
        <li>Fotografías de carácter profesional o institucional, direcciones de perfiles profesionales y referencias de identificación.</li>
        <li>Información pública relativa al ejercicio de un mandato, pertenencia a una cámara, grupo parlamentario u órgano institucional, en los términos del apartado 3.4.</li>
        <li>Correo electrónico profesional o institucional, datos de contacto de una unidad y teléfono profesional o institucional.</li>
        <li>Direcciones profesionales estimadas o verificadas, fecha, fuente, estado y resultado de las comprobaciones.</li>
        <li>Información sobre la procedencia, actualización, rectificación o supresión de los registros.</li>
      </ul>
      <p>No todas las fichas incluirán todas estas categorías. El Directorio no está destinado a recopilar domicilios privados, teléfonos de uso exclusivamente personal, correos particulares ajenos a la actividad profesional u otros datos de la esfera privada que no resulten pertinentes para el servicio.</p>
      <h4 style={sub}>3.2. Origen de la información</h4>
      <p>Los datos pueden obtenerse indirectamente a partir de:</p>
      <ul>
        <li>Diarios y boletines oficiales, nombramientos, directorios y organigramas administrativos, registros públicos y portales de transparencia.</li>
        <li>Sitios web de administraciones, parlamentos, instituciones europeas, organismos, empresas, asociaciones y otras entidades.</li>
        <li>Fuentes de información institucional, legislativa, regulatoria y de contratación pública.</li>
        <li>Perfiles profesionales y fotografías de relevancia profesional disponibles lícitamente, incluidos los datos visibles en perfiles consultados a través de la extensión de navegador.</li>
        <li>Datos básicos introducidos por los Usuarios para localizar interlocutores concretos.</li>
        <li>Proveedores especializados en búsqueda y enriquecimiento de información profesional.</li>
        <li>Resultados de procesos de búsqueda, estructuración, deducción, contraste y verificación técnica realizados por GovTalent.</li>
      </ul>
      <p>Entre las fuentes oficiales utilizadas pueden encontrarse el Boletín Oficial del Estado, DIR3, el Congreso de los Diputados, el Senado, parlamentos, administraciones y boletines autonómicos, instituciones europeas y directorios oficiales de los organismos correspondientes.</p>
      <p>GovTalent distinguirá, cuando proceda, la información procedente de una fuente de publicación de la obtenida mediante deducciones, verificaciones o aportaciones de terceros y facilitará al interesado la información disponible sobre su origen conforme al RGPD.</p>
      <p>El carácter público o profesional de un dato no elimina su protección jurídica ni autoriza automáticamente su reutilización.</p>
      <h4 style={sub}>3.3. Finalidades y legitimación</h4>
      <p>GovTalent utiliza esta información para:</p>
      <ul>
        <li>Crear, estructurar, mantener y actualizar el Directorio y el mapa de instituciones, cargos y organizaciones.</li>
        <li>Facilitar a los Usuarios autorizados la identificación de interlocutores y de sus funciones, áreas de responsabilidad y vías de contacto profesional.</li>
        <li>Permitir la búsqueda de personas y organizaciones mediante filtros, lenguaje natural y herramientas de IA.</li>
        <li>Buscar, enriquecer y verificar información profesional de personas incluidas o no previamente en el Directorio; incorporar registros nuevos cuando se justifique su identificación institucional; y corregir datos inexactos u obsoletos.</li>
        <li>Facilitar un seguimiento profesional de cambios de cargo, nombramientos y actividad institucional, normativa y regulatoria.</li>
        <li>Permitir que los Usuarios guarden y organicen contactos en listas, consulten datos según sus permisos y, cuando proceda, los exporten o utilicen desde servicios conectados.</li>
      </ul>
      <p>La base jurídica ordinaria para estos tratamientos es el interés legítimo de GovTalent y de los terceros que utilizan sus servicios en disponer de información profesional e institucional pertinente, contrastada y actualizada y en facilitar relaciones lícitas con las entidades en las que las personas desempeñan sus funciones, conforme al artículo 6.1.f) del RGPD.</p>
      <p>La aplicación de esta base requiere que el tratamiento sea necesario y proporcionado, que se ponderen las expectativas y los derechos de los interesados y que no prevalezcan sus intereses, derechos o libertades.</p>
      <p>Cuando concurran sus requisitos, será de aplicación lo previsto en el artículo 19 de la LOPDGDD respecto de los datos necesarios para la localización profesional y la función o puesto desempeñado, cuando su finalidad sea mantener relaciones con la entidad en la que el afectado presta servicios. Esta previsión no implica una autorización general para tratar otros datos, elaborar perfiles personales o utilizar información de contacto para cualquier finalidad.</p>
      <h4 style={sub}>3.4. Información de relevancia política o institucional y categorías especiales de datos</h4>
      <p>La Plataforma puede tratar información vinculada al ejercicio público de cargos, mandatos, pertenencia a grupos parlamentarios o funciones de representación, así como actuaciones y posicionamientos documentados en fuentes institucionales.</p>
      <p>Dicha información se utiliza para describir la dimensión institucional y profesional de la actividad. No se pretende inferir la ideología, las opiniones políticas privadas ni otras características sensibles de las personas, ni elaborar clasificaciones individuales de carácter ideológico.</p>
      <p>Cuando una información pueda revelar una categoría especial de datos, como opiniones políticas o afiliación sindical, GovTalent solo podrá tratarla si concurre, además de una base jurídica del artículo 6 del RGPD, una de las condiciones del artículo 9.2 del mismo Reglamento. Entre ellas, cuando resulte efectivamente aplicable, la circunstancia de que la propia persona haya hecho manifiestamente públicos esos datos; la mera aparición en una página o registro no equivale por sí sola a cumplir dicho requisito.</p>
      <p>Se respetarán asimismo las limitaciones específicas del artículo 9 de la LOPDGDD. No se utiliza el interés legítimo como habilitación autónoma para el tratamiento de categorías especiales de datos.</p>
      <p>Las fotografías se emplean con finalidad de identificación profesional y presentación del registro, no para el reconocimiento facial o la identificación biométrica automatizada.</p>
      <h3>4. Búsqueda, enriquecimiento y verificación de contactos</h3>
      <p>GovTalent permite localizar y verificar datos de contacto asociados a una persona en el ejercicio de su actividad profesional o institucional, incluso cuando dicha persona no figure previamente en el Directorio o cuando su dirección no esté publicada.</p>
      <p>Para ello puede utilizar:</p>
      <ul>
        <li>La consulta y el contraste de información disponible en el Directorio, fuentes institucionales y otras fuentes lícitamente accesibles.</li>
        <li>La búsqueda asistida por inteligencia artificial de datos profesionales y referencias documentadas.</li>
        <li>Proveedores especializados que consultan distintas fuentes de información profesional y devuelven correos de trabajo.</li>
        <li>La estimación de posibles direcciones de correo a partir del nombre de la persona, el dominio y los patrones de correo de su organización.</li>
        <li>La comprobación de dichas direcciones mediante servicios de verificación técnica, incluida la respuesta de los sistemas de correo; y el contraste, cuando esté disponible, con fuentes de publicación.</li>
      </ul>
      <p>A estos efectos, pueden comunicarse a los proveedores correspondientes el nombre, apellidos, institución u organización, cargo, dirección de perfil profesional cuando proceda, dominio o dirección de correo que se pretende comprobar. Se tratarán asimismo los resultados y estados de búsqueda y verificación.</p>
      <p>Una dirección estimada no se considera por el mero hecho de haber sido deducida una dirección publicada o confirmada. La verificación técnica tampoco acredita necesariamente la identidad de su titular, su consentimiento para ser contactado ni la entrega efectiva de mensajes.</p>
      <p>Los resultados de enriquecimiento, tanto las coincidencias como las comprobaciones sin resultado, pueden conservarse en registros compartidos gestionados por GovTalent para evitar repetir búsquedas, facilitar la actualización y servir futuras consultas autorizadas. Estos registros pueden comprender la identificación profesional, el dato encontrado o estimado, la procedencia disponible, el tipo de contacto, características de verificación, fechas y trazabilidad de la operación. Cuando se confirme información institucional suficiente, el registro correspondiente podrá incorporarse al Directorio general.</p>
      <p>El tratamiento de los datos de las personas objeto de búsqueda se rige por las bases, finalidades y límites del apartado 3, con especial atención a la proporcionalidad, exactitud, transparencia y posibilidad de oposición. La finalidad no es obtener datos de contacto privados o ajenos a su actividad profesional.</p>
      <p>La disponibilidad de un correo electrónico o teléfono profesional no constituye consentimiento de su titular para recibir publicidad, comunicaciones comerciales o campañas masivas. Quien utilice los datos deberá determinar la base jurídica de su propio tratamiento y respetar las normas aplicables a sus comunicaciones.</p>
      <h3>5. Información a las personas cuyos datos se obtienen indirectamente</h3>
      <p>Cuando GovTalent obtenga datos personales de fuentes distintas del propio interesado, cumplirá el deber de información establecido en el artículo 14 del RGPD.</p>
      <p>La información se facilitará en un plazo razonable desde la obtención de los datos y, como máximo, en un mes. Si los datos se utilizan antes para contactar con el interesado, se informará como máximo en esa primera comunicación; si antes se comunican a otro destinatario, se informará como máximo al efectuar la primera comunicación de datos.</p>
      <p>Las excepciones contempladas en el artículo 14.5 del RGPD solo podrán aplicarse en la medida en que se justifiquen sus requisitos en el caso concreto. En particular, si informar individualmente resulta imposible o supone un esfuerzo desproporcionado en los términos de la norma, GovTalent deberá documentar la valoración correspondiente, adoptar medidas adecuadas de protección de los derechos de los interesados y hacer pública la información exigida. El hecho de que los datos estén disponibles públicamente o de que el Directorio contenga numerosos registros no supone, por sí mismo, una exención.</p>
      <p>Cualquier persona, disponga o no de una cuenta en GovTalent, puede conocer si sus datos se tratan, solicitar información sobre su procedencia y destinatarios y ejercer sus derechos enviando una solicitud a <a href="mailto:hola@govtalent.app" style={aLink}>hola@govtalent.app</a>.</p>
      <h3>6. Inteligencia artificial, AI Finder y tratamiento automatizado</h3>
      <p>GovTalent utiliza o puede utilizar modelos de inteligencia artificial propios o de terceros para asistir en:</p>
      <ul>
        <li>La interpretación de búsquedas en lenguaje natural y su conversión en criterios de consulta de AI Finder.</li>
        <li>La búsqueda en fuentes profesionales e institucionales, la detección de coincidencias, la identificación de cargos e interlocutores y la organización de resultados.</li>
        <li>La búsqueda y contraste de correos y otros datos de contacto profesional, así como la estructuración de biografías o información institucional.</li>
        <li>La configuración y funcionamiento de agentes de monitorización, alertas, análisis de actividad legislativa o regulatoria y resúmenes de expedientes, documentos y fuentes.</li>
        <li>La preparación de listas, tareas, proyectos y otros contenidos profesionales.</li>
      </ul>
      <p>Para ejecutar estas funcionalidades pueden tratarse las consultas e instrucciones del Usuario, información profesional necesaria sobre las personas buscadas, documentos o información aportados voluntariamente, resultados generados y registros técnicos o de utilización del servicio.</p>
      <p>Los sistemas pueden filtrar, ordenar o relacionar datos en función de criterios de búsqueda, coincidencia e información profesional. Su finalidad es facilitar la identificación de información y no puntuar la personalidad, ideología, fiabilidad o aptitud de las personas ni adoptar decisiones que les produzcan efectos jurídicos o les afecten significativamente basándose exclusivamente en un tratamiento automatizado.</p>
      <p>Las estimaciones y resultados generados por IA pueden ser imprecisos. Las personas afectadas pueden solicitar su revisión o rectificación y ejercer sus derechos respecto de la utilización de sus datos.</p>
      <p>Cuando se utilicen proveedores externos de inteligencia artificial, GovTalent limitará la información transmitida a la necesaria para la finalidad del servicio, verificará las condiciones aplicables al tratamiento y utilizará, cuando proceda, las configuraciones y garantías que impidan usos incompatibles, incluido el entrenamiento de modelos para finalidades ajenas a la prestación del servicio.</p>
      <p>El Usuario no deberá incluir en las consultas información privada, confidencial o especialmente sensible sin una base jurídica adecuada.</p>
      <h3>7. Monitorización normativa, institucional y licitaciones</h3>
      <p>GovTalent permite configurar y utilizar agentes, alarmas y herramientas de seguimiento de la actividad normativa, institucional, legislativa, regulatoria y, cuando esté disponible, de contratación pública.</p>
      <p>En estas funcionalidades podrán tratarse las instrucciones y preferencias del Usuario, términos de búsqueda, normas o expedientes de referencia, instituciones y cargos seguidos, fechas, registros de actividad pública, contenidos de fuentes oficiales, resultados del análisis y datos de contacto necesarios para remitir los avisos.</p>
      <p>La monitorización de personas se limita a su actividad pública o profesional pertinente, vinculada a las funciones institucionales o a la información legítimamente disponible. No está destinada al seguimiento de su vida privada.</p>
      <p>Las alertas configuradas para prestar el servicio solicitado tienen carácter funcional y se distinguen de las comunicaciones comerciales. El Usuario puede gestionar sus preferencias de recepción y desactivar los avisos cuando disponga de los controles correspondientes.</p>
      <h3>8. Extensión de navegador e integraciones</h3>
      <h4 style={sub}>8.1. Extensión de GovTalent para Google Chrome</h4>
      <p>La extensión permite consultar el Directorio desde el navegador, reconocer organizaciones a partir del dominio de la página abierta, realizar búsquedas y localizar información profesional de personas que aparecen en páginas o perfiles abiertos por el Usuario.</p>
      <p>Cuando se utiliza el panel de GovTalent desde un perfil de LinkedIn, la extensión puede leer la información visible del perfil necesaria para identificar a la persona y presentar los resultados, como su nombre, titular profesional, organización, ubicación profesional, dirección del perfil y fotografía. Para buscar coincidencias en GovTalent se pueden transmitir a la Plataforma datos como el nombre, la organización y el titular profesional.</p>
      <p>Cuando exista una coincidencia identificada en el Directorio y se den las condiciones habilitadas, la extensión puede obtener una copia de la fotografía profesional visible en el perfil y enviarla a GovTalent para incorporarla al registro del Directorio, junto con la referencia de origen y la trazabilidad de su incorporación. La fotografía puede conservarse y mostrarse en consultas posteriores de otros Usuarios autorizados. Algunas imágenes pueden servirse mediante direcciones de archivo directamente accesibles.</p>
      <p>En otras páginas web, la extensión puede utilizar el dominio e icono de la pestaña activa para identificar la organización. Asimismo, cuando el Usuario emplee la opción de búsqueda sobre un texto seleccionado, se tratará dicho texto para ejecutar la consulta solicitada; puede almacenarse temporalmente en el navegador para trasladarlo al panel.</p>
      <p>Estas operaciones utilizan la sesión de GovTalent y los permisos autorizados en el navegador. La extensión no está destinada a rastrear de forma generalizada el historial de navegación ni a recopilar mensajes privados o contraseñas de páginas de terceros.</p>
      <p>El Usuario puede desactivar o desinstalar la extensión y administrar sus permisos en el navegador. Esta acción no elimina automáticamente la información que se haya incorporado legítimamente al Directorio ni impide el ejercicio de los derechos que correspondan a las personas cuyos datos se hayan tratado.</p>
      <h4 style={sub}>8.2. Conectores MCP y asistentes de inteligencia artificial</h4>
      <p>GovTalent permite conectar su cuenta con asistentes externos como Claude y ChatGPT mediante el protocolo MCP, para que, previa autorización, estos puedan consultar información o ejecutar acciones habilitadas en la Plataforma.</p>
      <p>En estas conexiones se pueden tratar:</p>
      <ul>
        <li>Identificadores de cuenta y del asistente conectado, autorización, permisos y datos técnicos necesarios para autenticar la conexión.</li>
        <li>Consultas y parámetros transmitidos a GovTalent para realizar búsquedas, obtener contactos o ejecutar otras funciones.</li>
        <li>Información y resultados devueltos al asistente, que pueden incluir datos profesionales o institucionales, listas, proyectos, alertas y otros contenidos autorizados.</li>
        <li>Registros de la herramienta utilizada, identificador de conexión, fecha y actividad necesaria para controlar el uso, la seguridad y la gestión de la integración.</li>
      </ul>
      <p>El asistente externo recibe la información necesaria para responder o ejecutar la solicitud según los permisos concedidos. El proveedor de dicho asistente puede tratar esa información de acuerdo con sus propias condiciones, configuración y política de privacidad, según la relación que mantenga con el Usuario y la función que desempeñe.</p>
      <p>El Usuario deberá revisar los permisos y las opciones de privacidad de los servicios externos que conecte y podrá gestionar o revocar la autorización de acceso mediante los mecanismos disponibles. La revocación no implica la supresión automática de los datos ya tratados por terceros.</p>
      <h4 style={sub}>8.3. Exportaciones e integraciones con otras herramientas</h4>
      <p>Si un Usuario exporta listas o conecta la Plataforma con aplicaciones externas, incluyendo herramientas de trabajo, hojas de cálculo, CRM o sistemas de su organización, los datos pueden pasar a ser tratados fuera de GovTalent.</p>
      <p>El Cliente deberá asegurarse de que dispone de los permisos y legitimación necesarios para esa comunicación y para los tratamientos posteriores. El proveedor externo tendrá la función de responsable o encargado que corresponda a sus propias actividades y a la relación existente entre las partes.</p>
      <h3>9. Finalidades y bases jurídicas de los tratamientos</h3>
      <table style={tableStyle}>
        <tbody>
          <tr><td style={th}>Finalidad</td><td style={th}>Base jurídica</td></tr>
          <tr><td style={tdLabel}>Registrar, autenticar y gestionar cuentas personales; prestar las funcionalidades solicitadas</td><td style={tdVal}>Ejecución del contrato o medidas precontractuales solicitadas por el interesado, artículo 6.1.b) del RGPD.</td></tr>
          <tr><td style={tdLabel}>Gestionar accesos y permisos de equipos, datos de representantes y personas autorizadas de Clientes</td><td style={tdVal}>Interés legítimo en gestionar la relación profesional y los accesos autorizados, artículo 6.1.f); ejecución del contrato cuando el interesado sea parte de este.</td></tr>
          <tr><td style={tdLabel}>Gestionar suscripciones, créditos, cobros y facturación</td><td style={tdVal}>Ejecución del contrato y cumplimiento de obligaciones fiscales, contables y otras obligaciones legales, artículos 6.1.b) y c).</td></tr>
          <tr><td style={tdLabel}>Crear, verificar, mantener y actualizar el Directorio, junto con la información profesional obtenida indirectamente</td><td style={tdVal}>Interés legítimo, previa ponderación de derechos e intereses, artículo 6.1.f), y artículo 19 de la LOPDGDD cuando concurran sus requisitos.</td></tr>
          <tr><td style={tdLabel}>Buscar, deducir, enriquecer y verificar datos de contacto profesional e incorporar resultados y fotografías pertinentes al Directorio</td><td style={tdVal}>Interés legítimo, artículo 6.1.f), con las garantías de minimización, exactitud, transparencia y proporcionalidad aplicables.</td></tr>
          <tr><td style={tdLabel}>Ejecutar AI Finder, consultas de IA, alertas, agentes de monitorización, listas, tareas, extensión de navegador e integraciones solicitadas</td><td style={tdVal}>Ejecución del contrato cuando el interesado sea parte; interés legítimo en prestar el servicio a equipos y tratar datos profesionales de terceros cuando resulte lícito.</td></tr>
          <tr><td style={tdLabel}>Tratar información de espacios privados del Cliente por su cuenta</td><td style={tdVal}>Instrucciones documentadas del Cliente como responsable, conforme al artículo 28 del RGPD; el Cliente determinará la base jurídica aplicable.</td></tr>
          <tr><td style={tdLabel}>Atender consultas, solicitudes de demostración, formación y soporte</td><td style={tdVal}>Medidas precontractuales solicitadas, ejecución del contrato o interés legítimo en atender comunicaciones, según corresponda.</td></tr>
          <tr><td style={tdLabel}>Gestionar comunicaciones comerciales</td><td style={tdVal}>Consentimiento, artículo 6.1.a), o interés legítimo, artículo 6.1.f), únicamente cuando exista una relación contractual previa y concurran las condiciones de la LSSI-CE.</td></tr>
          <tr><td style={tdLabel}>Proteger la Plataforma, prevenir el fraude y los usos abusivos, mantener registros técnicos y controlar permisos, seguridad y límites de utilización</td><td style={tdVal}>Interés legítimo en garantizar la seguridad y funcionamiento de la Plataforma, artículo 6.1.f), y obligaciones legales cuando proceda.</td></tr>
          <tr><td style={tdLabel}>Atender solicitudes de derechos, cumplir requerimientos y obligaciones de las autoridades competentes</td><td style={tdVal}>Cumplimiento de obligaciones legales, artículo 6.1.c).</td></tr>
          <tr><td style={tdLabel}>Formular, ejercer o defender reclamaciones y gestionar posibles responsabilidades</td><td style={tdVal}>Interés legítimo en la defensa de derechos, artículo 6.1.f), y la condición adicional legalmente exigible si se tratan categorías especiales de datos.</td></tr>
          <tr><td style={tdLabel}>Utilizar tecnologías no necesarias sujetas a consentimiento</td><td style={tdVal}>Consentimiento del Usuario, artículo 6.1.a), y normativa sobre cookies.</td></tr>
        </tbody>
      </table>
      <p>Cuando el tratamiento se base en un interés legítimo, GovTalent deberá valorar su necesidad y proporcionalidad y el impacto sobre los interesados, de modo que no prevalezcan los derechos y libertades de estos.</p>
      <p>El interés legítimo no sustituye al cumplimiento de los requisitos especiales del artículo 9 del RGPD ni al consentimiento que pudiera exigir la normativa sobre comunicaciones comerciales o cookies.</p>
      <p>Cuando la base jurídica sea el consentimiento, este podrá retirarse en cualquier momento sin que ello afecte a la licitud de los tratamientos realizados antes de su retirada.</p>
      <h3>10. Comunicaciones comerciales</h3>
      <p>GovTalent podrá enviar comunicaciones sobre sus productos, novedades o servicios cuando concurra una base jurídica válida y se respeten los requisitos de la Ley 34/2002, de servicios de la sociedad de la información y de comercio electrónico (LSSI-CE).</p>
      <p>Cuando se utilice la excepción basada en una relación contractual previa, esta se limitará a comunicaciones sobre productos o servicios propios similares a los contratados, siempre que los datos se hayan obtenido lícitamente y se facilite una opción sencilla y gratuita de oposición desde su recogida y en cada comunicación.</p>
      <p>El destinatario podrá dejar de recibir comunicaciones comerciales mediante el mecanismo de baja habilitado en las comunicaciones o escribiendo a <a href="mailto:hola@govtalent.app" style={aLink}>hola@govtalent.app</a>.</p>
      <p>Las comunicaciones imprescindibles para la prestación del servicio, la gestión de la cuenta, pagos, seguridad o avisos solicitados no tienen necesariamente carácter comercial y podrán mantenerse cuando sea preciso.</p>
      <h3>11. Destinatarios y proveedores</h3>
      <p>Los datos personales pueden comunicarse, según la finalidad y permisos aplicables, a:</p>
      <ul>
        <li>Usuarios y Clientes autorizados para consultar los datos profesionales e institucionales del Directorio, incluidos aquellos que accedan mediante funcionalidades habilitadas de búsqueda, exportación e integración.</li>
        <li>Administradores y miembros autorizados de un equipo, respecto de la información que les corresponda según sus permisos.</li>
        <li>Proveedores tecnológicos, de información profesional, infraestructura, autenticación, pagos, comunicaciones, inteligencia artificial, búsqueda, enriquecimiento y verificación de contactos.</li>
        <li>Herramientas, asistentes o servicios externos conectados por los Usuarios, dentro del alcance de las autorizaciones concedidas.</li>
        <li>Asesores y prestadores de servicios que deban intervenir en la gestión administrativa, fiscal, jurídica o técnica, cuando sea necesario.</li>
        <li>Administraciones públicas, tribunales y otras autoridades competentes cuando exista obligación legal u otra habilitación válida.</li>
      </ul>
      <p>Determinada información institucional o profesional puede estar disponible en las áreas públicas de la Plataforma cuando su difusión resulte lícita. El acceso a los datos de contacto y a las funcionalidades adicionales podrá estar sujeto a permisos, identificación y límites de utilización. La publicación de información en la parte pública de la Plataforma puede dar lugar a su indexación por motores de búsqueda.</p>
      <p>Entre los proveedores tecnológicos empleados o integrados para la prestación de los servicios, en función de las funcionalidades utilizadas, se encuentran:</p>
      <table style={tableStyle}>
        <tbody>
          <tr><td style={th}>Proveedor</td><td style={th}>Finalidad</td></tr>
          <tr><td style={tdLabel}>Supabase</td><td style={tdVal}>Autenticación, cuentas, bases de datos y almacenamiento.</td></tr>
          <tr><td style={tdLabel}>Vercel</td><td style={tdVal}>Alojamiento, infraestructura y funcionamiento de la aplicación.</td></tr>
          <tr><td style={tdLabel}>Resend</td><td style={tdVal}>Comunicaciones por correo electrónico, alertas y notificaciones.</td></tr>
          <tr><td style={tdLabel}>Google</td><td style={tdVal}>Correo electrónico, autenticación cuando el Usuario la elija, indexación y Search Console; gestión de citas cuando se utilice este servicio.</td></tr>
          <tr><td style={tdLabel}>Stripe</td><td style={tdVal}>Procesamiento de pagos, suscripciones y operaciones asociadas.</td></tr>
          <tr><td style={tdLabel}>Anthropic</td><td style={tdVal}>Modelos de inteligencia artificial, análisis de información y búsquedas asistidas, cuando se utilicen sus servicios.</td></tr>
          <tr><td style={tdLabel}>FullEnrich</td><td style={tdVal}>Localización y enriquecimiento de correos profesionales a través de sus fuentes y servicios de datos.</td></tr>
          <tr><td style={tdLabel}>MillionVerifier</td><td style={tdVal}>Comprobación técnica de direcciones de correo electrónico profesionales.</td></tr>
        </tbody>
      </table>
      <p>Los proveedores actuarán como encargados del tratamiento cuando traten datos por cuenta y bajo instrucciones de GovTalent, y como responsables independientes cuando determinen sus propias finalidades y medios de tratamiento. GovTalent aplicará las garantías y formalizará los acuerdos requeridos por el RGPD según la función de cada proveedor.</p>
      <p>El acceso de asistentes externos, como Claude o ChatGPT, mediante conectores autorizados por el Usuario se regirá adicionalmente por lo señalado en el apartado 8.</p>
      <h3>12. Transferencias internacionales de datos</h3>
      <p>El alojamiento de información en infraestructura situada en el Espacio Económico Europeo no excluye que determinados proveedores de servicios, operaciones de soporte, inteligencia artificial, búsqueda, verificación de contactos o integraciones puedan implicar el acceso o tratamiento de datos desde países terceros.</p>
      <p>Cuando GovTalent comunique datos personales a destinatarios situados fuera del Espacio Económico Europeo o permita su acceso internacional, aplicará los requisitos del capítulo V del RGPD. Las transferencias deberán ampararse, según el caso, en:</p>
      <ul>
        <li>Una decisión de adecuación de la Comisión Europea, incluida, cuando proceda, la adhesión válida del destinatario al Marco de Privacidad de Datos entre la Unión Europea y Estados Unidos dentro de su ámbito de aplicación.</li>
        <li>Cláusulas contractuales tipo u otro mecanismo de garantías adecuado, acompañado, cuando sea necesario, de una valoración de las circunstancias de la transferencia y de medidas complementarias.</li>
        <li>Otro mecanismo expresamente permitido por la normativa, cuando concurran sus requisitos.</li>
      </ul>
      <p>Las personas interesadas pueden solicitar información sobre los destinatarios, países de destino y garantías aplicables a sus datos, así como la forma de obtener una copia de estas, escribiendo a <a href="mailto:hola@govtalent.app" style={aLink}>hola@govtalent.app</a>.</p>
      <p>Cuando un Usuario conecte por su propia iniciativa servicios externos, deberá tener en cuenta las garantías aplicables al tratamiento por esos servicios, sin perjuicio de las obligaciones que competan a GovTalent.</p>
      <h3>13. Conservación de los datos</h3>
      <p>Los datos personales se conservarán durante el tiempo necesario para las finalidades para las que se traten y de acuerdo con los siguientes criterios:</p>
      <ul>
        <li><b>Cuenta y datos de acceso:</b> mientras se mantenga activa la cuenta y, tras su cierre, durante el tiempo necesario para gestionar su eliminación y, cuando proceda, atender obligaciones y responsabilidades.</li>
        <li><b>Suscripciones, créditos y pagos:</b> durante el tiempo requerido para gestionar el servicio, las operaciones y las posibles incidencias o reclamaciones. Los documentos fiscales y contables se conservarán durante los plazos establecidos por la normativa aplicable.</li>
        <li><b>Listas, tareas, proyectos, alertas y espacios de trabajo:</b> mientras se mantengan disponibles en la cuenta o durante el periodo indicado por el Cliente cuando GovTalent actúe como encargado, sin perjuicio de la gestión de copias de seguridad y obligaciones legales.</li>
        <li><b>Directorio:</b> mientras los datos conserven relevancia para la finalidad institucional o profesional que justifica su tratamiento, sujetos a revisión, actualización y, cuando corresponda, rectificación o supresión.</li>
        <li><b>Búsqueda, enriquecimiento y verificación de contactos:</b> durante el periodo necesario para reutilizar resultados actualizados, evitar búsquedas repetidas, garantizar su trazabilidad y atender rectificaciones. Los criterios técnicos de vigencia de una búsqueda no equivalen necesariamente al plazo de eliminación del registro; los datos que ya no resulten necesarios deberán suprimirse, bloquearse o anonimizarse.</li>
        <li><b>Fotografías de carácter profesional:</b> mientras sean pertinentes para identificar el cargo o registro y no proceda su rectificación o retirada, con arreglo a los mismos principios aplicables al Directorio.</li>
        <li><b>Registros de seguridad, accesos, uso de IA e integraciones:</b> durante el tiempo necesario para mantener la seguridad, gestionar el servicio, prevenir abusos, resolver incidencias y acreditar actuaciones cuando resulte preciso.</li>
        <li><b>Consultas y soporte:</b> durante el tiempo necesario para responder y realizar el seguimiento pertinente, así como para atender posibles responsabilidades.</li>
        <li><b>Comunicaciones comerciales:</b> mientras exista la base jurídica y la finalidad que justifiquen su tratamiento, hasta la retirada del consentimiento u oposición, cuando proceda.</li>
        <li><b>Solicitudes de derechos y listas de exclusión:</b> durante el tiempo necesario para acreditar su atención, evitar la reincorporación o reutilización indebida de datos y cumplir la normativa de protección de datos.</li>
      </ul>
      <p>Cuando los datos dejen de ser necesarios, se suprimirán, anonimizarán o bloquearán, según corresponda. Los datos bloqueados se conservarán únicamente durante los plazos de prescripción de las responsabilidades que pudieran derivarse de su tratamiento, conforme a la legislación aplicable.</p>
      <p>Las copias de seguridad pueden conservar información durante un periodo adicional limitado por sus ciclos técnicos de conservación y sobrescritura, debiendo protegerse frente a usos incompatibles.</p>
      <h3>14. Derechos de las personas interesadas</h3>
      <p>Las personas cuyos datos personales sean tratados por GovTalent, incluidas las incorporadas al Directorio aunque nunca se hayan registrado en la Plataforma, podrán ejercer, según los casos, los derechos de:</p>
      <ul>
        <li><b>Acceso:</b> conocer si se tratan sus datos, obtener información sobre ellos y solicitar una copia, incluida la información disponible sobre su procedencia y destinatarios.</li>
        <li><b>Rectificación:</b> corregir datos inexactos, como un cargo que ha cambiado, una fotografía incorrecta o un correo estimado que no les pertenece.</li>
        <li><b>Supresión:</b> solicitar la eliminación de sus datos en los supuestos legalmente previstos.</li>
        <li><b>Oposición:</b> oponerse a los tratamientos basados en interés legítimo por motivos relacionados con su situación particular; y, sin necesidad de alegar motivos, a su tratamiento con fines de mercadotecnia directa.</li>
        <li><b>Limitación del tratamiento:</b> solicitar que se restrinja el tratamiento en los supuestos previstos en el RGPD.</li>
        <li><b>Portabilidad:</b> recibir o transmitir los datos facilitados en las condiciones legalmente previstas, cuando proceda por la base jurídica y el carácter automatizado del tratamiento.</li>
        <li><b>Retirada del consentimiento:</b> cuando esta sea la base jurídica del tratamiento.</li>
        <li><b>Protección frente a decisiones individuales exclusivamente automatizadas:</b> cuando resulten aplicables las garantías previstas en el artículo 22 del RGPD.</li>
      </ul>
      <p>Para ejercer estos derechos, basta con enviar una solicitud a <a href="mailto:hola@govtalent.app" style={aLink}>hola@govtalent.app</a>, indicando el derecho que desea ejercer y la información necesaria para localizar los datos correspondientes.</p>
      <p>No será necesario crear una cuenta ni contratar ningún servicio. GovTalent podrá solicitar únicamente la información adicional necesaria para confirmar la identidad si existen dudas razonables sobre ella.</p>
      <p>GovTalent responderá en un máximo de un mes desde la recepción de la solicitud, con la posibilidad de ampliación prevista por el RGPD, informando al interesado de la causa de la demora dentro del primer mes. El ejercicio de derechos será gratuito, con las excepciones expresamente contempladas por la normativa.</p>
      <p>Cuando proceda rectificar, suprimir o limitar datos comunicados a otros destinatarios, GovTalent efectuará las notificaciones que exige el artículo 19 del RGPD, salvo que concurran las excepciones previstas en dicho artículo.</p>
      <p>Las solicitudes relacionadas con datos cuyo responsable sea un Cliente podrán trasladarse a este para su adecuada atención, sin perjuicio de las obligaciones propias de GovTalent.</p>
      <p>Cualquier persona puede presentar una reclamación ante la Agencia Española de Protección de Datos u otra autoridad de control competente.</p>
      <h3>15. Seguridad, protección de datos desde el diseño y exactitud</h3>
      <p>GovTalent adoptará medidas técnicas y organizativas apropiadas al riesgo de los tratamientos, teniendo en cuenta su naturaleza, alcance, contexto y finalidad. Estas medidas estarán orientadas a proteger la confidencialidad, integridad y disponibilidad de la información, prevenir accesos no autorizados y reducir el riesgo de pérdida, alteración, divulgación o utilización ilícita.</p>
      <p>Entre las medidas de protección pueden incluirse controles de autenticación, acceso y permisos, segregación de cuentas, registros de seguridad, límites de consulta y exportación y mecanismos de revisión, actualización y corrección de datos.</p>
      <p>En caso de producirse una violación de seguridad de datos personales, GovTalent actuará conforme a las obligaciones de evaluación, documentación y notificación a la autoridad o a las personas afectadas que resulten aplicables.</p>
      <p>GovTalent adoptará medidas razonables para mantener la información profesional e institucional exacta y actualizada. Las direcciones estimadas, las coincidencias de identidad, las fotografías y los resultados de IA o verificación pueden requerir su contraste o rectificación.</p>
      <p>El Usuario deberá custodiar sus credenciales, revisar los permisos concedidos a su equipo o a servicios externos y comunicar cualquier incidencia de seguridad o uso no autorizado de su cuenta.</p>
      <h3>16. Obligaciones de los Usuarios y Clientes respecto de datos de terceros</h3>
      <p>Cuando un Usuario facilite datos de otras personas para realizar búsquedas, crear listas o incorporar información a sus espacios de trabajo, deberá comprobar que cuenta con una habilitación válida para hacerlo y respetar los principios de finalidad, minimización y exactitud.</p>
      <p>La consulta, exportación o incorporación de los datos de GovTalent a un sistema externo no supone autorización para tratar esos datos con cualquier finalidad. El Cliente determinará, bajo su propia responsabilidad, la licitud de los tratamientos que realice y cumplirá los deberes de información, seguridad, conservación y atención de derechos correspondientes.</p>
      <p>No se podrán utilizar los datos para acosar, discriminar, crear perfiles ideológicos ilícitos, obtener información privada ajena a la finalidad profesional o realizar comunicaciones comerciales contrarias a la normativa.</p>
      <h3>17. Menores de edad</h3>
      <p>La Plataforma está dirigida a personas mayores de 18 años. Los menores no deberán registrarse. Si GovTalent tiene conocimiento de una cuenta de un menor o de la incorporación de datos de menores sin una base legal válida, adoptará las medidas de restricción, supresión o protección que procedan de acuerdo con la legislación aplicable.</p>
      <h3>18. Cookies y tecnologías similares</h3>
      <p>GovTalent utiliza cookies y tecnologías de almacenamiento necesarias para la autenticación, seguridad, mantenimiento de sesiones y funcionamiento técnico de la Plataforma.</p>
      <p>La utilización de cookies no esenciales o tecnologías que requieran consentimiento previo se realizará únicamente cuando se haya obtenido dicho consentimiento y se facilite la posibilidad de modificarlo o retirarlo.</p>
      <p>La información detallada sobre las cookies y tecnologías utilizadas se recoge en la <a href="/cookies" style={aLink}>Política de Cookies</a>.</p>
      <h3>19. Modificaciones de esta Política de Privacidad</h3>
      <p>GovTalent podrá actualizar esta Política de Privacidad para adaptarla a cambios normativos, organizativos, técnicos o relacionados con sus funcionalidades, tratamientos y proveedores.</p>
      <p>La versión vigente estará disponible en la Plataforma con su fecha de actualización. Cuando los cambios sean relevantes para las personas interesadas, se facilitará la información adicional y la comunicación que exija la normativa; si se pretende tratar datos para una nueva finalidad, se informará antes de iniciar el tratamiento ulterior y se recabará el consentimiento cuando resulte necesario.</p>
    </LegalPageShell>
  );
}

const aLink = { color: '#1d6f5c' };
const sub = { fontSize: 14, fontWeight: 700, margin: '18px 0 6px' };
const tableStyle = { width: '100%', borderCollapse: 'collapse', margin: '16px 0', fontSize: 13 };
const th = { padding: '6px 10px', fontWeight: 700, border: '.5px solid #e0dfd8', background: '#faf9f5', textAlign: 'left' };
const tdLabel = { padding: '6px 10px', fontWeight: 700, border: '.5px solid #e0dfd8', background: '#faf9f5', width: '30%' };
const tdVal = { padding: '6px 10px', border: '.5px solid #e0dfd8' };
const updatedTop = { marginTop: 0, fontSize: 12, color: '#999' };
