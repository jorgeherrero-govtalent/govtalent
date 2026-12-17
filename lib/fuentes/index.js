// Fuentes externas de personas, intercambiables. Para añadir una: un archivo
// con el mismo contrato que coresignal.js y una línea aquí.
import * as coresignal from './coresignal.js';
import * as linkedin from './linkedinCuenta.js';

export const FUENTES = { [coresignal.id]: coresignal, [linkedin.id]: linkedin };
