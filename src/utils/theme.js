// Blinkit-style design tokens for the customer app
export const COLORS = {
  yellow: '#F8CB46',
  customerHeader: '#DFF6E6',
  customerHeroTop: '#EAF8EE',
  green: '#0C831F',
  greenDark: '#096B19',
  greenLight: '#EAF6EC',
  text: '#1C1C1C',
  textMuted: '#666666',
  textLight: '#9C9C9C',
  border: '#E8E8E8',
  bg: '#F5F6F7',
  white: '#FFFFFF',
  blue: '#256FEF',
  red: '#E23744',
};

// export const IMAGE_BASE_URL = 'https://kisancart.in/storage/'; // Live
export const IMAGE_BASE_URL = 'http://10.0.3.87:8003/storage/'; // Local

// Category visuals: uses API image when available, else a tinted icon tile
const CATEGORY_STYLES = [
  { match: ['veg', 'veggie'], icon: 'carrot', bg: '#E8F5E9', color: '#2E7D32' },
  { match: ['fruit'], icon: 'food-apple', bg: '#FFF3E0', color: '#EF6C00' },
  { match: ['dairy', 'milk', 'bread'], icon: 'cup', bg: '#E3F2FD', color: '#1565C0' },
  { match: ['atta', 'rice', 'dal', 'grain'], icon: 'barley', bg: '#FFF8E1', color: '#A1781A' },
  { match: ['masala', 'oil', 'spice'], icon: 'shaker-outline', bg: '#FBE9E7', color: '#BF360C' },
  { match: ['snack'], icon: 'cookie', bg: '#FFF8E1', color: '#B26A00' },
  { match: ['tea', 'coffee'], icon: 'coffee', bg: '#EFEBE9', color: '#5D4037' },
  { match: ['drink', 'juice'], icon: 'cup-water', bg: '#E0F7FA', color: '#00838F' },
  { match: ['leaf', 'green', 'herb'], icon: 'leaf', bg: '#E8F5E9', color: '#2E7D32' },
];

export const getCategoryVisual = category => {
  const name = (category?.name || '').toLowerCase();
  const imagePath = category?.image || category?.image_path || category?.icon;
  const style = CATEGORY_STYLES.find(s => s.match.some(m => name.includes(m))) || {
    icon: 'basket-outline',
    bg: '#EAF6EC',
    color: COLORS.green,
  };
  const image = imagePath
    ? { uri: imagePath.startsWith('http') ? imagePath : `${IMAGE_BASE_URL}${imagePath}` }
    : null;
  return { ...style, image };
};
