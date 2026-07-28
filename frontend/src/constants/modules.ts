import { COLORS } from './theme';

export const MODULES = [
  { key: 'overview', label: 'Обзор', icon: 'grid-outline', color: '#0A84FF' },
  { key: 'defects', label: 'Замечания', icon: 'warning-outline', color: '#FF3B30' },
  { key: 'report', label: 'Отчёт по стройке', icon: 'people-outline', color: '#34C759' },
  { key: 'planned', label: 'Плановые работы', icon: 'calendar-outline', color: '#FF9500' },
  { key: 'completed', label: 'Выполненные работы', icon: 'checkmark-done-outline', color: '#30D158' },
  { key: 'disputes', label: 'Спорные вопросы', icon: 'chatbubbles-outline', color: '#AF52DE' },
  { key: 'materials', label: 'Поставки материала', icon: 'cube-outline', color: '#5856D6' },
  { key: 'gpr', label: 'ГПР', icon: 'stats-chart-outline', color: '#00C7BE' },
  { key: 'journals', label: 'Журналы', icon: 'book-outline', color: '#8E8E93' },
] as const;

export const JOURNAL_TYPES = [
  { value: 'general', label: 'Общих работ', color: COLORS.info },
  { value: 'author_supervision', label: 'Авторского надзора', color: '#5856D6' },
  { value: 'construction_control', label: 'Строительного контроля', color: '#0A84FF' },
];

export const PLAN_PERIODS = [
  { value: 'day', label: 'День' },
  { value: 'week', label: 'Неделя' },
  { value: 'month', label: 'Месяц' },
  { value: 'year', label: 'Год' },
];

export const DISPUTE_STATUSES = [
  { value: 'open', label: 'Открыто', color: COLORS.error },
  { value: 'in_negotiation', label: 'В обсуждении', color: COLORS.warning },
  { value: 'resolved', label: 'Решено', color: COLORS.success },
  { value: 'escalated', label: 'Эскалация', color: '#AF52DE' },
];

export const MATERIAL_STATUSES = [
  { value: 'expected', label: 'Ожидается', color: COLORS.warning },
  { value: 'delivered', label: 'Доставлено', color: COLORS.success },
  { value: 'rejected', label: 'Отклонено', color: COLORS.error },
  { value: 'partial', label: 'Частично', color: '#0A84FF' },
];
