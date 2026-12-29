import heroFallback from '../assets/hero-fallback.svg';
import scanFallback from '../assets/scan-fallback.svg';
import doctorFallback from '../assets/doctor-fallback.svg';
import sectorDeficiencies from '../assets/sector-deficiencies.svg';
import sectorDehydration from '../assets/sector-dehydration.svg';
import sectorMalnutrition from '../assets/sector-malnutrition.svg';
import sectorPressure from '../assets/sector-pressure.svg';
import sectorDiabetes from '../assets/sector-diabetes.svg';
import sectorAnaemia from '../assets/sector-anaemia.svg';
import yogaFallback from '../assets/yoga-fallback.svg';

// Photographs are verified Unsplash CDN URLs. Every image component also has a
// local SVG fallback, so the interface never shows a broken image.
export const IMAGES = {
  hero: 'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=1200&q=85',
  heroFallback,
  fruits: 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=1000&q=85',
  doctor: 'https://images.unsplash.com/photo-1538108149393-fbbd81895907?w=1000&q=85',
  doctorFallback,
  lab: 'https://images.unsplash.com/photo-1584982751601-97dcc096659c?w=1000&q=85',
  medicine: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=1000&q=85',
  xray: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=1000&q=85',
  packet: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=1000&q=85',
  nutrition: 'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?w=1000&q=85',
  yoga: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=1000&q=85',
  clinic: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=1000&q=85',
  scanFallback,
  yogaFallback,
};

export const SECTOR_IMAGES = {
  deficiencies: sectorDeficiencies,
  dehydration: sectorDehydration,
  malnutrition: sectorMalnutrition,
  bloodPressure: sectorPressure,
  diabetes: sectorDiabetes,
  anaemia: sectorAnaemia,
};
