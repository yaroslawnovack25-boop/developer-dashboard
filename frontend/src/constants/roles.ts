import { COLORS } from './theme';

export const ROLES: { value: string; label: string; short: string; color: string }[] = [
  { value: 'construction_control', label: 'Строительный контроль', short: 'СК', color: '#0A84FF' },
  { value: 'author_supervision', label: 'Авторский надзор', short: 'АН', color: '#5856D6' },
  { value: 'client', label: 'Заказчик', short: 'ЗК', color: '#AF52DE' },
  { value: 'general_contractor', label: 'Ген. подрядчик', short: 'ГП', color: '#FF9500' },
  { value: 'subcontractor', label: 'Субподрядчик', short: 'СП', color: '#FF9F0A' },
  { value: 'foreman', label: 'Прораб', short: 'ПР', color: '#FF375F' },
  { value: 'project_manager', label: 'Руководитель проекта', short: 'РП', color: '#30B0C7' },
];

export const roleByValue = (v?: string | null) => ROLES.find((r) => r.value === v);

export const DEFECT_STATUSES: { value: string; label: string; color: string }[] = [
  { value: 'open', label: 'Открыто', color: COLORS.error },
  { value: 'in_progress', label: 'В работе', color: COLORS.warning },
  { value: 'review', label: 'На проверке', color: '#0A84FF' },
  { value: 'closed', label: 'Закрыто', color: COLORS.success },
];

export const statusByValue = (v?: string | null) =>
  DEFECT_STATUSES.find((s) => s.value === v) || DEFECT_STATUSES[0];

export const PRIORITIES: { value: string; label: string; color: string }[] = [
  { value: 'low', label: 'Низкий', color: COLORS.info },
  { value: 'medium', label: 'Средний', color: COLORS.warning },
  { value: 'high', label: 'Высокий', color: '#FF6B00' },
  { value: 'critical', label: 'Критический', color: COLORS.error },
];

export const priorityByValue = (v?: string | null) =>
  PRIORITIES.find((p) => p.value === v) || PRIORITIES[1];
