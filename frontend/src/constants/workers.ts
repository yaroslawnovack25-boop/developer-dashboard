export const WORKER_CATEGORIES = [
  { value: 'monolith', label: 'Монолитчики', icon: 'construct-outline', color: '#0A84FF' },
  { value: 'masonry', label: 'Кладочники', icon: 'grid-outline', color: '#FF9500' },
  { value: 'finishing', label: 'Отделочники', icon: 'brush-outline', color: '#AF52DE' },
  { value: 'electrical', label: 'Электрики', icon: 'flash-outline', color: '#FFCC00' },
  { value: 'plumbing', label: 'Сантехники', icon: 'water-outline', color: '#5AC8FA' },
  { value: 'roofing', label: 'Кровельщики', icon: 'home-outline', color: '#FF3B30' },
  { value: 'welding', label: 'Сварщики', icon: 'flame-outline', color: '#FF6B35' },
  { value: 'general_labor', label: 'Разнорабочие', icon: 'people-outline', color: '#8E8E93' },
  { value: 'engineers', label: 'Инженеры/ИТР', icon: 'clipboard-outline', color: '#30B0C7' },
  { value: 'painting', label: 'Маляры', icon: 'color-palette-outline', color: '#34C759' },
];

export const workerByValue = (v?: string | null) =>
  WORKER_CATEGORIES.find((w) => w.value === v);

// Real SkyGroup Development project images (from crawled sites)
// Птица: facade of the санаторно-курортный комплекс
export const PROJECT_IMAGES: Record<string, string> = {
  'Птица': 'https://optim.tildacdn.com/tild3935-6563-4965-b832-656336376536/-/format/webp/_2.jpg.webp',
  'СкайСоулРезорт': 'https://skysoul.ru/images/tild3063-3433-4832-b465-643737663533__gemini_generated_ima.jpg',
  'Сантерра': 'https://optim.tildacdn.com/tild6230-6432-4031-b763-666366303863/-/cover/699x699/center/center/-/format/webp/_3__.png.webp',
};

// Brand colors for projects (used for accents and cards)
export const PROJECT_ACCENT: Record<string, string> = {
  'Птица': '#0A84FF',        // deep blue — sea theme
  'СкайСоулРезорт': '#5856D6', // premium purple
  'Сантерра': '#00A896',      // teal — nature/vineyards
};

export const SKY_BRAND = '#0A2E5C'; // SkyGroup Development corporate deep blue
