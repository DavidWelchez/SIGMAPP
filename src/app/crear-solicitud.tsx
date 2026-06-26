import { useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, TopNavInset } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { loadSolicitudCatalogs, saveSolicitud } from '@/services/solicitudes-api';
import {
  getPendingSolicitud,
  updatePendingSolicitudPayload,
} from '@/services/solicitudes-store';
import type {
  CatalogItem,
  CatalogSource,
  CrearSolicitudPayload,
  SolicitudCatalogs,
  SolicitudEquipoPayload,
} from '@/types/solicitudes';

type SelectFieldProps = {
  disabled?: boolean;
  label: string;
  options: CatalogItem[];
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
};

type DateFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

type MessageTone = 'info' | 'success' | 'warning' | 'error';

type AlertState = {
  message: string;
  title: string;
  tone: MessageTone;
  visible: boolean;
};

const EMPTY_CATALOGS: SolicitudCatalogs = {
  areas: [],
  zonas: [],
  tiposEquipo: [],
  proveedores: [],
  contratos: [],
  acompActividades: [],
  tiposSolicitud: [],
};

function todayInputValue() {
  return new Date().toISOString().slice(0, 10);
}

function padDatePart(value: number) {
  return String(value).padStart(2, '0');
}

function toInputDate(date: Date) {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;
}

function parseInputDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);

  if (!year || !month || !day) {
    return new Date();
  }

  return new Date(year, month - 1, day);
}

function formatDisplayDate(value: string) {
  const date = parseInputDate(value);
  return date.toLocaleDateString();
}

function formatMonthTitle(date: Date) {
  return date.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

function currentTimeValue() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function getAlertAccent(tone: MessageTone) {
  if (tone === 'success') {
    return '#2d3d70';
  }

  if (tone === 'warning') {
    return '#D8902F';
  }

  if (tone === 'error') {
    return '#D85A45';
  }

  return '#2d3d70';
}

function getAlertIcon(tone: MessageTone) {
  if (tone === 'success') {
    return 'OK';
  }

  if (tone === 'warning') {
    return '!';
  }

  if (tone === 'error') {
    return 'x';
  }

  return 'i';
}

function DateField({ label, value, onChange }: DateFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const parsed = parseInputDate(value);
    return new Date(parsed.getFullYear(), parsed.getMonth(), 1);
  });
  const selectedDate = parseInputDate(value);
  const calendarDays = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days: (Date | null)[] = [];

    for (let index = 0; index < firstDay; index += 1) {
      days.push(null);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      days.push(new Date(year, month, day));
    }

    return days;
  }, [visibleMonth]);

  function moveMonth(offset: number) {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }

  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <Pressable
        onPress={() => {
          const parsed = parseInputDate(value);
          setVisibleMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
          setIsOpen((open) => !open);
        }}
        style={({ pressed }) => [styles.input, styles.selectInput, pressed && styles.pressed]}>
        <ThemedText>{formatDisplayDate(value)}</ThemedText>
        <ThemedText themeColor="textSecondary">{isOpen ? '^' : 'v'}</ThemedText>
      </Pressable>

      {isOpen ? (
        <ThemedView type="backgroundElement" style={styles.calendar}>
          <View style={styles.calendarHeader}>
            <Pressable
              onPress={() => moveMonth(-1)}
              style={({ pressed }) => [styles.calendarNavButton, pressed && styles.pressed]}>
              <ThemedText type="smallBold">{'<'}</ThemedText>
            </Pressable>

            <ThemedText type="smallBold" style={styles.calendarTitle}>
              {formatMonthTitle(visibleMonth)}
            </ThemedText>

            <Pressable
              onPress={() => moveMonth(1)}
              style={({ pressed }) => [styles.calendarNavButton, pressed && styles.pressed]}>
              <ThemedText type="smallBold">{'>'}</ThemedText>
            </Pressable>
          </View>

          <View style={styles.weekGrid}>
            {['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((dayName, index) => (
              <ThemedText
                key={`${dayName}-${index}`}
                type="small"
                themeColor="textSecondary"
                style={styles.weekDay}>
                {dayName}
              </ThemedText>
            ))}
          </View>

          <View style={styles.dayGrid}>
            {calendarDays.map((day, index) => {
              const isSelected = day ? toInputDate(day) === toInputDate(selectedDate) : false;

              return (
                <Pressable
                  key={day ? toInputDate(day) : `empty-${index}`}
                  disabled={!day}
                  onPress={() => {
                    if (!day) {
                      return;
                    }

                    onChange(toInputDate(day));
                    setIsOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.dayButton,
                    !day && styles.emptyDayButton,
                    isSelected && styles.selectedDayButton,
                    pressed && styles.pressed,
                  ]}>
                  {day ? (
                    <ThemedText type="smallBold" style={isSelected && styles.selectedDayText}>
                      {day.getDate()}
                    </ThemedText>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </ThemedView>
      ) : null}
    </View>
  );
}

function findItem(options: CatalogItem[], value: string) {
  return options.find((option) => option.id === value);
}

function SelectField({ disabled, label, options, placeholder, value, onChange }: SelectFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const selected = findItem(options, value);

  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <Pressable
        disabled={disabled}
        onPress={() => setIsOpen((open) => !open)}
        style={({ pressed }) => [
          styles.input,
          styles.selectInput,
          disabled && styles.disabledInput,
          pressed && styles.pressed,
        ]}>
        <ThemedText themeColor={selected ? 'text' : 'textSecondary'} numberOfLines={1}>
          {selected?.nombre ?? placeholder}
        </ThemedText>
        <ThemedText themeColor="textSecondary">{isOpen ? '^' : 'v'}</ThemedText>
      </Pressable>

      {isOpen ? (
        <ThemedView type="backgroundElement" style={styles.optionList}>
          {options.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              Sin datos disponibles
            </ThemedText>
          ) : (
            options.map((option) => (
              <Pressable
                key={option.id}
                onPress={() => {
                  onChange(option.id);
                  setIsOpen(false);
                }}
                style={({ pressed }) => [
                  styles.optionRow,
                  option.id === value && styles.optionRowActive,
                  pressed && styles.pressed,
                ]}>
                <ThemedText type="smallBold">{option.nombre}</ThemedText>
                {option.detalle ? (
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
                    {option.detalle}
                  </ThemedText>
                ) : null}
              </Pressable>
            ))
          )}
        </ThemedView>
      ) : null}
    </View>
  );
}

export default function CrearSolicitudScreen() {
  const { user } = useAuth();
  const params = useLocalSearchParams<{ localId?: string | string[] }>();
  const editLocalId = Array.isArray(params.localId) ? params.localId[0] : params.localId;
  const [catalogs, setCatalogs] = useState<SolicitudCatalogs>(EMPTY_CATALOGS);
  const [catalogSource, setCatalogSource] = useState<CatalogSource>('empty');
  const [alert, setAlert] = useState<AlertState>({
    message: '',
    title: '',
    tone: 'info',
    visible: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isEditLoading, setIsEditLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [actividad, setActividad] = useState('');
  const [areaId, setAreaId] = useState('');
  const [zonaId, setZonaId] = useState('');
  const [tipoSolicitud, setTipoSolicitud] = useState('');
  const [contratoId, setContratoId] = useState('');
  const [proveedorId, setProveedorId] = useState('');
  const [acompActividadId, setAcompActividadId] = useState('');
  const [numOC, setNumOC] = useState('');
  const [fechaInicio, setFechaInicio] = useState(todayInputValue);
  const [horaInicio, setHoraInicio] = useState(currentTimeValue);
  const [comentarioSolicitante, setComentarioSolicitante] = useState('');

  const [selectedEquipoId, setSelectedEquipoId] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [horas, setHoras] = useState('1');
  const [equipos, setEquipos] = useState<SolicitudEquipoPayload[]>([]);
  const canCreateSolicitud = !!user && (user.permisoAdmin || user.permisoSolicitante);

  useEffect(() => {
    if (!alert.visible) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      setAlert((current) => ({ ...current, visible: false }));
    }, 2400);

    return () => {
      clearTimeout(timeout);
    };
  }, [alert.visible]);

  useEffect(() => {
    let isMounted = true;

    async function load() {
      if (!user || !canCreateSolicitud) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      const result = await loadSolicitudCatalogs(user.nickName);

      if (!isMounted) {
        return;
      }

      setCatalogs(result.catalogs);
      setCatalogSource(result.source);
      if (!editLocalId) {
        setTipoSolicitud(result.catalogs.tiposSolicitud[0]?.id ?? '');
        setAreaId(result.catalogs.areas[0]?.id ?? '');
        setZonaId(result.catalogs.zonas[0]?.id ?? '');
      }
      setIsLoading(false);
    }

    load();

    return () => {
      isMounted = false;
    };
  }, [editLocalId, canCreateSolicitud, user]);

  useEffect(() => {
    if (!editLocalId) {
      return undefined;
    }

    const localId = editLocalId;
    let isMounted = true;

    async function loadLocalSolicitud() {
      setIsEditLoading(true);

      try {
        const pendingSolicitud = await getPendingSolicitud(localId);

        if (!isMounted) {
          return;
        }

        if (!pendingSolicitud) {
          setAlert({
            message: 'No se encontro una solicitud local pendiente para editar.',
            title: 'Solicitud no disponible',
            tone: 'error',
            visible: true,
          });
          return;
        }

        const { payload } = pendingSolicitud;

        setActividad(payload.actividad);
        setAreaId(payload.areaId);
        setZonaId(payload.zonaId);
        setTipoSolicitud(payload.tipoSolicitud);
        setContratoId(payload.contratoId);
        setProveedorId(payload.proveedorId);
        setAcompActividadId(payload.acompActividadId);
        setNumOC(payload.numOC);
        setFechaInicio(payload.fechaInicio);
        setHoraInicio(payload.horaInicio);
        setComentarioSolicitante(payload.comentarioSolicitante);
        setEquipos(payload.equipos);
        setSelectedEquipoId('');
        setCantidad('1');
        setHoras('1');
      } catch (loadError) {
        if (!isMounted) {
          return;
        }

        const errorMessage =
          loadError instanceof Error
            ? loadError.message
            : 'No se pudo cargar la solicitud local.';
        setAlert({
          message: errorMessage,
          title: 'No se pudo abrir',
          tone: 'error',
          visible: true,
        });
      } finally {
        if (isMounted) {
          setIsEditLoading(false);
        }
      }
    }

    loadLocalSolicitud();

    return () => {
      isMounted = false;
    };
  }, [editLocalId]);

  const selectedEquipo = useMemo(
    () => findItem(catalogs.tiposEquipo, selectedEquipoId),
    [catalogs.tiposEquipo, selectedEquipoId],
  );
  const cantidadValue = Number(cantidad);
  const horasValue = Number(horas);
  const costoPreview =
    selectedEquipo && Number.isFinite(cantidadValue) && Number.isFinite(horasValue)
      ? (selectedEquipo.precio ?? 0) * cantidadValue * horasValue
      : 0;
  const totalCosto = equipos.reduce((total, equipo) => total + equipo.costoEstimado, 0);
  const totalHoras = equipos.reduce((total, equipo) => total + equipo.horasEstimadas, 0);

  function buildSelectedEquipoLine() {
    if (!selectedEquipoId) {
      return null;
    }

    if (!selectedEquipo || cantidadValue <= 0 || horasValue <= 0) {
      return null;
    }

    return {
      tipoEquipoId: selectedEquipo.id,
      tipoEquipoNombre: selectedEquipo.nombre,
      cantidad: cantidadValue,
      horasEstimadas: horasValue,
      costoEstimado: costoPreview,
      operador: false,
    };
  }

  function addEquipo() {
    const nextEquipo = buildSelectedEquipoLine();

    if (!nextEquipo) {
      showAlert('error', 'Revisar solicitud', 'Seleccione un tipo de equipo e ingrese cantidad y horas validas.');
      return;
    }

    setEquipos((current) => [...current, nextEquipo]);
    setSelectedEquipoId('');
    setCantidad('1');
    setHoras('1');
  }

  function buildPayload() {
    if (!user) {
      return {
        ok: false as const,
        message: 'No hay usuario autenticado.',
      };
    }

    if (!actividad.trim()) {
      return {
        ok: false as const,
        message: 'Ingrese la actividad.',
      };
    }

    if (!areaId) {
      return {
        ok: false as const,
        message: 'Seleccione el centro de costos.',
      };
    }

    if (!zonaId) {
      return {
        ok: false as const,
        message: 'Seleccione la zona de trabajo.',
      };
    }

    const selectedEquipoLine = buildSelectedEquipoLine();
    const payloadEquipos = selectedEquipoLine ? [...equipos, selectedEquipoLine] : equipos;

    if (payloadEquipos.length === 0) {
      return {
        ok: false as const,
        message:
          'Seleccione un tipo de equipo. Si ya lo selecciono, revise cantidad y horas antes de guardar.',
      };
    }

    const payload: CrearSolicitudPayload = {
      usuarioSolicitante: user.nickName,
      actividad: actividad.trim(),
      fechaInicio,
      horaInicio,
      zonaId,
      areaId,
      comentarioSolicitante: comentarioSolicitante.trim(),
      tipoSolicitud: tipoSolicitud || 'Normal',
      acompActividadId,
      numOC: numOC.trim(),
      contratoId,
      proveedorId,
      descuentoStock: false,
      equipos: payloadEquipos,
    };

    return {
      ok: true as const,
      payload,
      addedSelectedEquipo: Boolean(selectedEquipoLine),
    };
  }

  function clearAfterSave(addedSelectedEquipo: boolean) {
    setActividad('');
    setNumOC('');
    setComentarioSolicitante('');
    setEquipos([]);

    if (addedSelectedEquipo) {
      setSelectedEquipoId('');
      setCantidad('1');
      setHoras('1');
    }
  }

  function showAlert(tone: MessageTone, title: string, nextMessage: string) {
    setAlert({
      message: nextMessage,
      title,
      tone,
      visible: true,
    });
  }

  async function submit() {
    const payloadResult = buildPayload();

    if (!payloadResult.ok) {
      showAlert('error', 'Revisar solicitud', payloadResult.message);
      return;
    }

    try {
      setIsSaving(true);

      if (editLocalId) {
        await updatePendingSolicitudPayload(editLocalId, payloadResult.payload);

        if (payloadResult.addedSelectedEquipo) {
          setEquipos(payloadResult.payload.equipos);
          setSelectedEquipoId('');
          setCantidad('1');
          setHoras('1');
        }

        showAlert(
          'success',
          'Solicitud actualizada',
          'Solicitud actualizada correctamente en modo local.',
        );
        return;
      }

      const result = await saveSolicitud(payloadResult.payload);
      const nextTone =
        result.status === 'api' || result.status === 'local' ? 'success' : 'error';
      const nextTitle =
        result.status === 'api'
          ? 'Guardado correcto'
          : result.status === 'local'
            ? 'Guardado local'
            : 'No se pudo guardar';
      const nextMessage =
        result.status === 'api'
          ? 'Solicitud guardada correctamente en SIGMA.'
          : result.status === 'local'
            ? 'Solicitud guardada correctamente en modo local. Queda pendiente de sincronizacion.'
            : result.message;

      showAlert(nextTone, nextTitle, nextMessage);

      if (result.status !== 'error') {
        clearAfterSave(payloadResult.addedSelectedEquipo);
      }
    } catch (submitError) {
      const errorMessage =
        submitError instanceof Error ? submitError.message : 'No se pudo guardar la solicitud.';
      showAlert('error', 'No se pudo guardar', errorMessage);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <Modal
        animationType="fade"
        transparent
        visible={alert.visible}
        onRequestClose={() => setAlert((current) => ({ ...current, visible: false }))}>
        <View style={styles.alertOverlay}>
          <ThemedView type="backgroundElement" style={styles.alertCard}>
            <View style={[styles.alertIcon, { borderColor: getAlertAccent(alert.tone) }]}>
              <ThemedText style={[styles.alertIconText, { color: getAlertAccent(alert.tone) }]}>
                {getAlertIcon(alert.tone)}
              </ThemedText>
            </View>

            <ThemedText type="subtitle" style={styles.alertTitle}>
              {alert.title}
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.alertMessage} selectable>
              {alert.message}
            </ThemedText>

            <Pressable
              onPress={() => setAlert((current) => ({ ...current, visible: false }))}
              style={({ pressed }) => [
                styles.alertButton,
                { backgroundColor: getAlertAccent(alert.tone) },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="smallBold" style={styles.alertButtonText}>
                OK
              </ThemedText>
            </Pressable>
          </ThemedView>
        </View>
      </Modal>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.titleGroup}>
            <ThemedText type="title">
              {!canCreateSolicitud
                ? 'Acceso restringido'
                : editLocalId
                  ? 'Editar solicitud local'
                  : 'Crear solicitud'}
            </ThemedText>
            <ThemedText themeColor="textSecondary">
              {!canCreateSolicitud
                ? 'Esta pantalla requiere permisos de solicitante'
                : editLocalId
                ? 'Solo se actualiza la copia guardada en modo local'
                : catalogSource === 'api'
                  ? 'Conectado con SIGMA'
                  : catalogSource === 'local'
                    ? 'Trabajando con datos locales'
                    : 'Pendiente de catalogos'}
            </ThemedText>
          </View>

          {!canCreateSolicitud ? (
            <ThemedView type="backgroundElement" style={styles.restrictedCard}>
              <ThemedText type="smallBold">No tienes permisos para ver esta seccion.</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Solicita a un administrador que active el permiso de solicitante en SIGMA.
              </ThemedText>
            </ThemedView>
          ) : isLoading || isEditLoading ? (
            <ThemedView type="backgroundElement" style={styles.loadingBox}>
              <ActivityIndicator />
              <ThemedText themeColor="textSecondary">
                {isEditLoading ? 'Cargando solicitud local...' : 'Preparando formulario...'}
              </ThemedText>
            </ThemedView>
          ) : (
            <>
              <ThemedView type="backgroundElement" style={styles.card}>
                <View style={styles.field}>
                  <ThemedText type="smallBold">Solicitado por</ThemedText>
                  <ThemedText selectable style={styles.readonlyText}>
                    {user?.nickName}
                  </ThemedText>
                </View>

                <View style={styles.field}>
                  <ThemedText type="smallBold">Actividad</ThemedText>
                  <TextInput
                    value={actividad}
                    onChangeText={setActividad}
                    placeholder="Ej. Cargue de material"
                    placeholderTextColor="#8F959E"
                    style={styles.input}
                  />
                </View>

                <SelectField
                  label="Centro de costos"
                  options={catalogs.areas}
                  placeholder="Seleccione centro"
                  value={areaId}
                  onChange={setAreaId}
                />

                <SelectField
                  label="Zona de trabajo"
                  options={catalogs.zonas}
                  placeholder="Seleccione zona"
                  value={zonaId}
                  onChange={setZonaId}
                />

                <SelectField
                  label="Tipo de solicitud"
                  options={catalogs.tiposSolicitud}
                  placeholder="Seleccione tipo"
                  value={tipoSolicitud}
                  onChange={setTipoSolicitud}
                />

                <SelectField
                  label="Contrato"
                  options={catalogs.contratos}
                  placeholder="Sin contrato"
                  value={contratoId}
                  onChange={setContratoId}
                />

                <SelectField
                  label="Proveedor"
                  options={catalogs.proveedores}
                  placeholder="Sin proveedor"
                  value={proveedorId}
                  onChange={setProveedorId}
                />

                <SelectField
                  label="Categoria de actividad"
                  options={catalogs.acompActividades}
                  placeholder="Seleccione categoria"
                  value={acompActividadId}
                  onChange={setAcompActividadId}
                />

                <View style={styles.inlineFields}>
                  <View style={styles.inlineField}>
                    <DateField
                      label="Fecha inicio"
                      value={fechaInicio}
                      onChange={setFechaInicio}
                    />
                  </View>

                  <View style={[styles.field, styles.inlineField]}>
                    <ThemedText type="smallBold">Hora inicio</ThemedText>
                    <TextInput
                      value={horaInicio}
                      onChangeText={setHoraInicio}
                      placeholder="hh:mm"
                      placeholderTextColor="#8F959E"
                      style={styles.input}
                    />
                  </View>
                </View>

                <View style={styles.field}>
                  <ThemedText type="smallBold">Numero orden compra</ThemedText>
                  <TextInput
                    value={numOC}
                    onChangeText={setNumOC}
                    placeholder="Opcional"
                    placeholderTextColor="#8F959E"
                    style={styles.input}
                  />
                </View>

                <View style={styles.field}>
                  <ThemedText type="smallBold">Detalles del trabajo</ThemedText>
                  <TextInput
                    value={comentarioSolicitante}
                    onChangeText={setComentarioSolicitante}
                    multiline
                    placeholder="Detalle breve del trabajo requerido"
                    placeholderTextColor="#8F959E"
                    style={[styles.input, styles.textArea]}
                  />
                </View>
              </ThemedView>

              <ThemedView type="backgroundElement" style={styles.card}>
                <View style={styles.cardHeader}>
                  <View>
                    <ThemedText type="subtitle">Tipos de equipo</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {equipos.length} lineas, {totalHoras} horas
                    </ThemedText>
                  </View>
                  {totalCosto > 0 ? (
                    <ThemedText type="smallBold">L {totalCosto.toFixed(2)}</ThemedText>
                  ) : null}
                </View>

                <SelectField
                  label="Tipo de equipo"
                  options={catalogs.tiposEquipo}
                  placeholder="Seleccione equipo"
                  value={selectedEquipoId}
                  onChange={setSelectedEquipoId}
                />

                <View style={styles.inlineFields}>
                  <View style={[styles.field, styles.inlineField]}>
                    <ThemedText type="smallBold">Cantidad</ThemedText>
                    <TextInput
                      value={cantidad}
                      onChangeText={setCantidad}
                      keyboardType="numeric"
                      placeholder="1"
                      placeholderTextColor="#8F959E"
                      style={styles.input}
                    />
                  </View>

                  <View style={[styles.field, styles.inlineField]}>
                    <ThemedText type="smallBold">Horas</ThemedText>
                    <TextInput
                      value={horas}
                      onChangeText={setHoras}
                      keyboardType="numeric"
                      placeholder="1"
                      placeholderTextColor="#8F959E"
                      style={styles.input}
                    />
                  </View>
                </View>

                <ThemedView type="backgroundSelected" style={styles.costPreview}>
                  <ThemedText type="small" themeColor="textSecondary">
                    Costo estimado
                  </ThemedText>
                  {costoPreview > 0 ? (
                    <ThemedText type="smallBold">L {costoPreview.toFixed(2)}</ThemedText>
                  ) : null}
                </ThemedView>

                <Pressable onPress={addEquipo} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
                  <ThemedText type="smallBold" style={styles.secondaryButtonText}>
                    Agregar equipo
                  </ThemedText>
                </Pressable>

                <View style={styles.equipmentList}>
                  {equipos.map((equipo, index) => (
                    <ThemedView
                      key={`${equipo.tipoEquipoId}-${index}`}
                      type="backgroundSelected"
                      style={styles.equipmentRow}>
                      <View style={styles.equipmentText}>
                        <ThemedText type="smallBold">{equipo.tipoEquipoNombre}</ThemedText>
                        <ThemedText type="small" themeColor="textSecondary">
                          Cant. {equipo.cantidad} - Horas {equipo.horasEstimadas} - L{' '}
                          {equipo.costoEstimado.toFixed(2)}
                        </ThemedText>
                      </View>
                      <Pressable
                        onPress={() =>
                          setEquipos((current) => current.filter((_, itemIndex) => itemIndex !== index))
                        }
                        style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}>
                        <ThemedText type="smallBold" style={styles.removeButtonText}>
                          Quitar
                        </ThemedText>
                      </Pressable>
                    </ThemedView>
                  ))}
                </View>
              </ThemedView>

              <Pressable
                disabled={isSaving}
                onPress={submit}
                style={({ pressed }) => [
                  styles.submitButton,
                  isSaving && styles.submitButtonDisabled,
                  pressed && styles.pressed,
                ]}>
                {isSaving ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <ThemedText type="smallBold" style={styles.submitText}>
                    {editLocalId ? 'Actualizar solicitud local' : 'Guardar solicitud'}
                  </ThemedText>
                )}
              </Pressable>

            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  alertOverlay: {
    flex: 1,
    padding: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  alertCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: Spacing.two,
    padding: Spacing.four,
    alignItems: 'center',
    gap: Spacing.three,
  },
  alertIcon: {
    width: 78,
    height: 78,
    borderWidth: 4,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertIconText: {
    fontSize: 42,
    lineHeight: 48,
    fontWeight: '800',
  },
  alertTitle: {
    textAlign: 'center',
  },
  alertMessage: {
    textAlign: 'center',
    lineHeight: 22,
  },
  alertButton: {
    minHeight: 46,
    alignSelf: 'stretch',
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  alertButtonText: {
    color: '#ffffff',
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: TopNavInset + Spacing.four,
    paddingBottom: BottomTabInset + Spacing.five,
    gap: Spacing.three,
  },
  titleGroup: {
    gap: Spacing.one,
  },
  loadingBox: {
    minHeight: 180,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  restrictedCard: {
    borderRadius: Spacing.two,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  card: {
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  field: {
    gap: Spacing.two,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#343940',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    color: '#FFFFFF',
    backgroundColor: '#17191C',
    fontSize: 16,
  },
  disabledInput: {
    opacity: 0.6,
  },
  selectInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  optionList: {
    borderRadius: Spacing.two,
    padding: Spacing.two,
    gap: Spacing.one,
  },
  optionRow: {
    borderRadius: Spacing.two,
    padding: Spacing.two,
    gap: Spacing.one,
  },
  optionRowActive: {
    backgroundColor: 'rgba(216, 90, 69, 0.18)',
  },
  calendar: {
    borderRadius: Spacing.two,
    padding: Spacing.two,
    gap: Spacing.two,
  },
  calendarHeader: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  calendarNavButton: {
    width: 40,
    height: 40,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  calendarTitle: {
    flex: 1,
    textAlign: 'center',
    textTransform: 'capitalize',
  },
  weekGrid: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  weekDay: {
    flex: 1,
    textAlign: 'center',
  },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  dayButton: {
    width: `${(100 - 6) / 7}%`,
    aspectRatio: 1,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  emptyDayButton: {
    backgroundColor: 'transparent',
  },
  selectedDayButton: {
    backgroundColor: '#D85A45',
  },
  selectedDayText: {
    color: '#ffffff',
  },
  readonlyText: {
    minHeight: 44,
    textAlignVertical: 'center',
  },
  inlineFields: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  inlineField: {
    minWidth: 140,
    flex: 1,
  },
  textArea: {
    minHeight: 104,
    paddingTop: Spacing.three,
    textAlignVertical: 'top',
  },
  costPreview: {
    minHeight: 52,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  secondaryButton: {
    minHeight: 46,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2d3d70',
  },
  secondaryButtonText: {
    color: '#ffffff',
  },
  equipmentList: {
    gap: Spacing.two,
  },
  equipmentRow: {
    borderRadius: Spacing.two,
    padding: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  equipmentText: {
    flex: 1,
    minWidth: 0,
  },
  removeButton: {
    minHeight: 36,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4A1E1D',
  },
  removeButtonText: {
    color: '#ffffff',
  },
  submitButton: {
    minHeight: 54,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D85A45',
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitText: {
    color: '#ffffff',
  },
  pressed: {
    opacity: 0.8,
  },
});
