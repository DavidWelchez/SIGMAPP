export type CatalogSource = 'api' | 'local' | 'empty';

export type CatalogItem = {
  id: string;
  nombre: string;
  detalle?: string;
  precio?: number;
  estado?: string;
  extra?: Record<string, unknown>;
};

export type SolicitudCatalogs = {
  areas: CatalogItem[];
  zonas: CatalogItem[];
  tiposEquipo: CatalogItem[];
  proveedores: CatalogItem[];
  contratos: CatalogItem[];
  acompActividades: CatalogItem[];
  tiposSolicitud: CatalogItem[];
};

export type SolicitudEquipoPayload = {
  tipoEquipoId: string;
  tipoEquipoNombre: string;
  cantidad: number;
  horasEstimadas: number;
  costoEstimado: number;
  operador: boolean;
};

export type CrearSolicitudPayload = {
  usuarioSolicitante: string;
  actividad: string;
  fechaInicio: string;
  horaInicio: string;
  zonaId: string;
  areaId: string;
  comentarioSolicitante: string;
  estado: number;
  fasesAprobacion: number;
  tipoSolicitud: string;
  acompActividadId: string;
  numOC: string;
  contratoId: string;
  proveedorId: string;
  descuentoStock: boolean;
  equipos: SolicitudEquipoPayload[];
};

export type LoadCatalogsResult = {
  catalogs: SolicitudCatalogs;
  message: string;
  source: CatalogSource;
};

export type SaveSolicitudResult =
  | { status: 'api'; message: string }
  | { status: 'local'; localId: string; message: string }
  | { status: 'error'; message: string };

export type SolicitudListItem = {
  id: string;
  codigo?: number;
  source: 'api' | 'local';
  title: string;
  solicitante: string;
  fechaRegistro: string;
  centroCostos: string;
  zona: string;
  estado: string;
  detalles?: string;
  localError?: string;
};

export type LoadSolicitudesResult = {
  solicitudes: SolicitudListItem[];
  message: string;
  source: 'api' | 'local';
  syncedCount: number;
};
