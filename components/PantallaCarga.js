// Al entrar, hasta saber quién es el usuario: el imagotipo en negro, en
// movimiento, a pantalla completa (Jorge, 19-12-2026). Dentro, cada página
// usa .spinner, que es el mismo imagotipo en pequeño (globals.css).
export default function PantallaCarga() {
  return (
    <div className="gt-carga" role="status" aria-label="Cargando GovTalent">
      <div className="spinner" />
    </div>
  );
}
