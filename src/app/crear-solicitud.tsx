import { useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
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
import type { SigmaUser } from '@/types/auth';

type SelectFieldProps = {
  disabled?: boolean;
  label: string;
  options: CatalogItem[];
  placeholder: string;
  showDetails?: boolean;
  value: string;
  onChange: (value: string) => void;
};

type DateFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

type TimeFieldProps = {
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

const TIME_HOURS = Array.from({ length: 24 }, (_, index) => padDatePart(index));
const TIME_MINUTES = Array.from({ length: 60 }, (_, index) => padDatePart(index));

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

function parseTimeValue(value: string) {
  const [rawHour, rawMinute] = value.split(':').map(Number);
  const hour = Number.isInteger(rawHour) && rawHour >= 0 && rawHour <= 23 ? rawHour : 0;
  const minute = Number.isInteger(rawMinute) && rawMinute >= 0 && rawMinute <= 59 ? rawMinute : 0;

  return {
    hour: padDatePart(hour),
    minute: padDatePart(minute),
  };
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

    while (days.length % 7 !== 0) {
      days.push(null);
    }

    return days;
  }, [visibleMonth]);
  const calendarWeeks = useMemo(() => {
    const weeks: (Date | null)[][] = [];

    for (let index = 0; index < calendarDays.length; index += 7) {
      weeks.push(calendarDays.slice(index, index + 7));
    }

    return weeks;
  }, [calendarDays]);

  function moveMonth(offset: number) {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }

  function openPicker() {
    const parsed = parseInputDate(value);
    setVisibleMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    setIsOpen(true);
  }

  function selectDate(date: Date) {
    onChange(toInputDate(date));
    setIsOpen(false);
  }

  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <Pressable
        onPress={openPicker}
        style={({ pressed }) => [styles.input, styles.selectInput, pressed && styles.pressed]}>
        <ThemedText>{formatDisplayDate(value)}</ThemedText>
        <ThemedText themeColor="textSecondary">v</ThemedText>
      </Pressable>

      <Modal
        animationType="fade"
        transparent
        visible={isOpen}
        onRequestClose={() => setIsOpen(false)}>
        <View style={styles.pickerOverlay}>
          <ThemedView type="backgroundElement" style={styles.datePickerCard}>
            <View style={styles.pickerTopBar}>
              <View>
                <ThemedText type="small" themeColor="textSecondary">
                  Seleccionar fecha
                </ThemedText>
                <ThemedText type="subtitle">{formatDisplayDate(value)}</ThemedText>
              </View>

              <Pressable
                onPress={() => setIsOpen(false)}
                style={({ pressed }) => [styles.pickerIconButton, pressed && styles.pressed]}>
                <ThemedText type="smallBold">x</ThemedText>
              </Pressable>
            </View>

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
              {calendarWeeks.map((week, weekIndex) => (
                <View key={`week-${weekIndex}`} style={styles.dayRow}>
                  {week.map((day, dayIndex) => {
                    const isSelected = day ? toInputDate(day) === toInputDate(selectedDate) : false;
                    const isToday = day ? toInputDate(day) === todayInputValue() : false;

                    return (
                      <Pressable
                        key={day ? toInputDate(day) : `empty-${weekIndex}-${dayIndex}`}
                        disabled={!day}
                        onPress={() => {
                          if (day) {
                            selectDate(day);
                          }
                        }}
                        style={({ pressed }) => [
                          styles.dayButton,
                          !day && styles.emptyDayButton,
                          isToday && styles.todayDayButton,
                          isSelected && styles.selectedDayButton,
                          pressed && styles.pressed,
                        ]}>
                        {day ? (
                          <ThemedText
                            type="smallBold"
                            style={isSelected ? styles.selectedDayText : undefined}>
                            {day.getDate()}
                          </ThemedText>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>

            <View style={styles.pickerActions}>
              <Pressable
                onPress={() => selectDate(new Date())}
                style={({ pressed }) => [styles.pickerSecondaryButton, pressed && styles.pressed]}>
                <ThemedText type="smallBold">Hoy</ThemedText>
              </Pressable>

              <Pressable
                onPress={() => setIsOpen(false)}
                style={({ pressed }) => [styles.pickerPrimaryButton, pressed && styles.pressed]}>
                <ThemedText type="smallBold" style={styles.pickerPrimaryText}>
                  Listo
                </ThemedText>
              </Pressable>
            </View>
          </ThemedView>
        </View>
      </Modal>
    </View>
  );
}

function TimeField({ label, value, onChange }: TimeFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedTime = parseTimeValue(value);

  function setTime(hour: string, minute: string) {
    onChange(`${hour}:${minute}`);
  }

  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <Pressable
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [styles.input, styles.selectInput, pressed && styles.pressed]}>
        <ThemedText>{`${selectedTime.hour}:${selectedTime.minute}`}</ThemedText>
        <ThemedText themeColor="textSecondary">v</ThemedText>
      </Pressable>

      <Modal
        animationType="fade"
        transparent
        visible={isOpen}
        onRequestClose={() => setIsOpen(false)}>
        <View style={styles.pickerOverlay}>
          <ThemedView type="backgroundElement" style={styles.timePickerCard}>
            <View style={styles.pickerTopBar}>
              <View>
                <ThemedText type="small" themeColor="textSecondary">
                  Seleccionar hora
                </ThemedText>
                <ThemedText type="subtitle">{`${selectedTime.hour}:${selectedTime.minute}`}</ThemedText>
              </View>

              <Pressable
                onPress={() => setIsOpen(false)}
                style={({ pressed }) => [styles.pickerIconButton, pressed && styles.pressed]}>
                <ThemedText type="smallBold">x</ThemedText>
              </Pressable>
            </View>

            <View style={styles.timeColumns}>
              <View style={styles.timeColumn}>
                <ThemedText type="smallBold" style={styles.timeColumnTitle}>
                  Hora
                </ThemedText>
                <ScrollView style={styles.timeScroll} contentContainerStyle={styles.timeScrollContent}>
                  {TIME_HOURS.map((hour) => {
                    const isSelected = hour === selectedTime.hour;

                    return (
                      <Pressable
                        key={hour}
                        onPress={() => setTime(hour, selectedTime.minute)}
                        style={({ pressed }) => [
                          styles.timeOption,
                          isSelected && styles.timeOptionActive,
                          pressed && styles.pressed,
                        ]}>
                        <ThemedText
                          type="smallBold"
                          style={isSelected ? styles.selectedDayText : undefined}>
                          {hour}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.timeColumn}>
                <ThemedText type="smallBold" style={styles.timeColumnTitle}>
                  Minuto
                </ThemedText>
                <ScrollView style={styles.timeScroll} contentContainerStyle={styles.timeScrollContent}>
                  {TIME_MINUTES.map((minute) => {
                    const isSelected = minute === selectedTime.minute;

                    return (
                      <Pressable
                        key={minute}
                        onPress={() => setTime(selectedTime.hour, minute)}
                        style={({ pressed }) => [
                          styles.timeOption,
                          isSelected && styles.timeOptionActive,
                          pressed && styles.pressed,
                        ]}>
                        <ThemedText
                          type="smallBold"
                          style={isSelected ? styles.selectedDayText : undefined}>
                          {minute}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </View>

            <Pressable
              onPress={() => setIsOpen(false)}
              style={({ pressed }) => [styles.pickerPrimaryButton, pressed && styles.pressed]}>
              <ThemedText type="smallBold" style={styles.pickerPrimaryText}>
                Listo
              </ThemedText>
            </Pressable>
          </ThemedView>
        </View>
      </Modal>
    </View>
  );
}

function findItem(options: CatalogItem[], value: string) {
  return options.find((option) => option.id === value);
}

function getTiposSolicitudOptions(apiOptions: CatalogItem[], user: SigmaUser | null) {
  if (apiOptions.length > 0 || !user) {
    return apiOptions;
  }

  const options: CatalogItem[] = [];

  if (user.permisoTipoContrato) {
    options.push({ id: 'Contrato', nombre: 'Contrato' });
  }

  if (user.permisoTipoSolicitud) {
    options.push({ id: 'Solicitud', nombre: 'Solicitud' });
  }

  return options;
}

function isTipoContrato(value: string) {
  return value.toLowerCase() === 'contrato';
}

function isTipoSolicitud(value: string) {
  return value.toLowerCase() === 'solicitud';
}

function SelectField({
  disabled,
  label,
  options,
  placeholder,
  showDetails = true,
  value,
  onChange,
}: SelectFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const selected = findItem(options, value);

  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <Pressable
        disabled={disabled}
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [
          styles.input,
          styles.selectInput,
          disabled && styles.disabledInput,
          pressed && styles.pressed,
        ]}>
        <ThemedText themeColor={selected ? 'text' : 'textSecondary'} numberOfLines={1}>
          {selected?.nombre ?? placeholder}
        </ThemedText>
        <ThemedText themeColor="textSecondary">v</ThemedText>
      </Pressable>

      <Modal
        animationType="fade"
        transparent
        visible={isOpen}
        onRequestClose={() => setIsOpen(false)}>
        <View style={styles.pickerOverlay}>
          <ThemedView type="backgroundElement" style={styles.selectPickerCard}>
            <View style={styles.pickerTopBar}>
              <View style={styles.pickerTitleGroup}>
                <ThemedText type="small" themeColor="textSecondary">
                  Seleccionar
                </ThemedText>
                <ThemedText type="subtitle" numberOfLines={1}>
                  {label}
                </ThemedText>
              </View>

              <Pressable
                onPress={() => setIsOpen(false)}
                style={({ pressed }) => [styles.pickerIconButton, pressed && styles.pressed]}>
                <ThemedText type="smallBold">x</ThemedText>
              </Pressable>
            </View>

            {options.length === 0 ? (
              <ThemedView type="backgroundSelected" style={styles.emptyOptionBox}>
                <ThemedText type="small" themeColor="textSecondary">
                  Sin datos disponibles
                </ThemedText>
              </ThemedView>
            ) : (
              <ScrollView
                style={styles.selectOptionScroll}
                contentContainerStyle={styles.selectOptionList}>
                {options.map((option) => (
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
                    {showDetails && option.detalle ? (
                      <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
                        {option.detalle}
                      </ThemedText>
                    ) : null}
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </ThemedView>
        </View>
      </Modal>
    </View>
  );
}

export default function CrearSolicitudScreen() {
  const { user } = useAuth();
  const router = useRouter();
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
  const [incluyeOperador, setIncluyeOperador] = useState(false);
  const [equipos, setEquipos] = useState<SolicitudEquipoPayload[]>([]);
  const canCreateSolicitud = !!user && (user.permisoAdmin || user.permisoSolicitante);
  const isContratoType = isTipoContrato(tipoSolicitud);
  const isSolicitudType = isTipoSolicitud(tipoSolicitud);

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
        setTipoSolicitud(getTiposSolicitudOptions(result.catalogs.tiposSolicitud, user)[0]?.id ?? '');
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
        setIncluyeOperador(false);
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

  useEffect(() => {
    if (isSolicitudType) {
      setContratoId('');
      return;
    }

    if (isContratoType) {
      setProveedorId('');
    }
  }, [isContratoType, isSolicitudType]);

  const selectedEquipo = useMemo(
    () => findItem(catalogs.tiposEquipo, selectedEquipoId),
    [catalogs.tiposEquipo, selectedEquipoId],
  );
  const tiposSolicitudOptions = useMemo(
    () => getTiposSolicitudOptions(catalogs.tiposSolicitud, user),
    [catalogs.tiposSolicitud, user],
  );
  const cantidadValue = Number(cantidad);
  const horasValue = Number(horas);
  const costoPreview =
    selectedEquipo && Number.isFinite(cantidadValue) && Number.isFinite(horasValue)
      ? (selectedEquipo.precio ?? 0) * cantidadValue * horasValue
      : 0;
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
      operador: incluyeOperador,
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
    setIncluyeOperador(false);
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

    const selectedTipoSolicitud = findItem(tiposSolicitudOptions, tipoSolicitud);

    if (!selectedTipoSolicitud) {
      return {
        ok: false as const,
        message: 'Seleccione un tipo de solicitud valido.',
      };
    }

    if (isTipoContrato(selectedTipoSolicitud.id) && !contratoId) {
      return {
        ok: false as const,
        message: 'Seleccione el contrato.',
      };
    }

    if (isTipoSolicitud(selectedTipoSolicitud.id) && !proveedorId) {
      return {
        ok: false as const,
        message: 'Seleccione el proveedor.',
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

    const fasesAprobacion = user.fasesAprobacion ?? 0;
    const estado = fasesAprobacion > 0 ? 1 : 3;
    const payload: CrearSolicitudPayload = {
      usuarioSolicitante: user.nickName,
      actividad: actividad.trim(),
      fechaInicio,
      horaInicio,
      zonaId,
      areaId,
      comentarioSolicitante: comentarioSolicitante.trim(),
      estado,
      fasesAprobacion,
      tipoSolicitud: selectedTipoSolicitud.id,
      acompActividadId,
      numOC: numOC.trim(),
      contratoId: isTipoContrato(selectedTipoSolicitud.id) ? contratoId : '',
      proveedorId: isTipoSolicitud(selectedTipoSolicitud.id) ? proveedorId : '',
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
        router.replace('/');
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
        router.replace('/');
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
                  options={tiposSolicitudOptions}
                  placeholder="Seleccione tipo"
                  value={tipoSolicitud}
                  onChange={setTipoSolicitud}
                />
                {tiposSolicitudOptions.length === 0 ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    El usuario no tiene permisos para tipo Contrato o Solicitud en SIGMA.
                  </ThemedText>
                ) : null}

                <SelectField
                  disabled={!isContratoType}
                  label="Contrato"
                  options={catalogs.contratos}
                  placeholder={isSolicitudType ? 'No aplica para solicitud' : 'Seleccione contrato'}
                  value={contratoId}
                  onChange={setContratoId}
                />

                <SelectField
                  disabled={!isSolicitudType}
                  label="Proveedor"
                  options={catalogs.proveedores}
                  placeholder={isContratoType ? 'No aplica para contrato' : 'Seleccione proveedor'}
                  value={proveedorId}
                  onChange={setProveedorId}
                />

                <SelectField
                  label="Categoria de actividad"
                  options={catalogs.acompActividades}
                  placeholder="Seleccione categoria"
                  showDetails={false}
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

                  <View style={styles.inlineField}>
                    <TimeField
                      label="Hora inicio"
                      value={horaInicio}
                      onChange={setHoraInicio}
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

                <Pressable
                  onPress={() => setIncluyeOperador((current) => !current)}
                  style={({ pressed }) => [styles.checkboxRow, pressed && styles.pressed]}>
                  <View style={[styles.checkbox, incluyeOperador && styles.checkboxChecked]}>
                    {incluyeOperador ? (
                      <ThemedText type="smallBold" style={styles.checkboxMark}>
                        X
                      </ThemedText>
                    ) : null}
                  </View>
                  <ThemedText>Incluye operador</ThemedText>
                </Pressable>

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
                          Cant. {equipo.cantidad} - Horas {equipo.horasEstimadas} - Operador:{' '}
                          {equipo.operador ? 'Si' : 'No'}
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
    borderWidth: 1,
    borderColor: '#D8DEE8',
    padding: Spacing.four,
    alignItems: 'center',
    gap: Spacing.three,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 28,
    elevation: 4,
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
    borderWidth: 1,
    borderColor: '#D8DEE8',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  restrictedCard: {
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: '#D8DEE8',
    padding: Spacing.four,
    gap: Spacing.two,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  card: {
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: '#D8DEE8',
    padding: Spacing.three,
    gap: Spacing.three,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 2,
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
    borderColor: '#D8DEE8',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    color: '#111827',
    backgroundColor: '#FBFCFE',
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
  pickerOverlay: {
    flex: 1,
    padding: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  datePickerCard: {
    width: '100%',
    maxWidth: 390,
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  timePickerCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  selectPickerCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '78%',
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  pickerTopBar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  pickerTitleGroup: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.one,
  },
  pickerIconButton: {
    width: 38,
    height: 38,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF2F7',
  },
  selectOptionScroll: {
    maxHeight: 420,
  },
  selectOptionList: {
    gap: Spacing.one,
  },
  emptyOptionBox: {
    minHeight: 72,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.three,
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
    backgroundColor: '#EEF2F7',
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
    gap: Spacing.one,
  },
  dayRow: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  dayButton: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  emptyDayButton: {
    backgroundColor: 'transparent',
  },
  selectedDayButton: {
    backgroundColor: '#D85A45',
  },
  todayDayButton: {
    borderWidth: 1,
    borderColor: '#D85A45',
  },
  selectedDayText: {
    color: '#ffffff',
  },
  pickerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  pickerSecondaryButton: {
    minHeight: 44,
    flex: 1,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF2F7',
  },
  pickerPrimaryButton: {
    minHeight: 44,
    flex: 1,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D85A45',
  },
  pickerPrimaryText: {
    color: '#ffffff',
  },
  timeColumns: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  timeColumn: {
    flex: 1,
    gap: Spacing.two,
  },
  timeColumnTitle: {
    textAlign: 'center',
  },
  timeScroll: {
    maxHeight: 240,
    borderRadius: Spacing.two,
    backgroundColor: '#F8FAFC',
  },
  timeScrollContent: {
    padding: Spacing.one,
    gap: Spacing.one,
  },
  timeOption: {
    minHeight: 40,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeOptionActive: {
    backgroundColor: '#D85A45',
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
  checkboxRow: {
    minHeight: 44,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#98A2B3',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxChecked: {
    borderColor: '#2d3d70',
    backgroundColor: '#2d3d70',
  },
  checkboxMark: {
    color: '#ffffff',
    fontSize: 13,
    lineHeight: 16,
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
    backgroundColor: '#9B1C1C',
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
