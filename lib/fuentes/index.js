// Fuentes externas de personas, intercambiables. Para añadir una: un archivo
// con el mismo contrato que coresignal.js y una línea aquí. LinkedIn va aparte
// (linkedinCuenta.js): busca con la cuenta de cada usuario.
import * as coresignal from './coresignal.js';

export const FUENTES = { [coresignal.id]: coresignal };
