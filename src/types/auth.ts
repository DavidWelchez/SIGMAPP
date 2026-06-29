export type SigmaUser = {
  nickName: string;
  nombre: string;
  correo: string;
  estado: string;
  proveedor: number;
  fasesAprobacion: number;
  permisoAdmin: boolean;
  permisoSolicitante: boolean;
  permisoAprobador: boolean;
  permisoCobrador: boolean;
  permisoReportes: boolean;
  permisoSolicitudes: boolean;
  permisoAdminCatalogo: boolean;
  permisoValidar: boolean;
  permisoPresupuesto: boolean;
  permisoContratos: boolean;
  permisoTipoSolicitud: boolean;
  permisoTipoContrato: boolean;
};

export type AuthSource = 'api' | 'local';

export type SavedSession = {
  nickName: string;
  source: AuthSource;
  loggedInAt: string;
  authToken?: string;
  tokenExpiresAt?: string;
};
