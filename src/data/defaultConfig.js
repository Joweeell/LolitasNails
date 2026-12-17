import { DEFAULT_OPEN_DAYS } from '../utils/availabilityDays.js';

export const DEFAULT_CONFIG = {
  textos: {
    titulo: 'El cuidado que tus uñas merecen',
    descripcion:
      'Elige tu servicio y agenda tu hora en minutos. Atendemos con dedicación y cariño.',
    eyebrow: 'Nail Studio · Santiago',
  },
  servicios: [
    {
      nombre: 'Manicura clásica',
      precio: '$8.990',
      duracion: '45 min',
      descripcion: 'Lima, cutícula y esmaltado tradicional de larga duración',
    },
    {
      nombre: 'Semipermanente',
      precio: '$14.990',
      duracion: '60 min',
      descripcion: 'Esmalte curado con luz UV que dura hasta 3 semanas',
    },
    {
      nombre: 'Uñas acrílicas',
      precio: '$22.990',
      duracion: '90 min',
      descripcion: 'Extensiones moldeadas y personalizadas a tu gusto',
    },
    {
      nombre: 'Nail art',
      precio: '$18.990',
      duracion: '75 min',
      descripcion: 'Diseños únicos y creativos para expresar tu estilo',
    },
    {
      nombre: 'Pedicura completa',
      precio: '$16.990',
      duracion: '60 min',
      descripcion: 'Hidratación, exfoliación, lima y esmaltado de pies',
    },
    {
      nombre: 'Retiro + remodelado',
      precio: '$19.990',
      duracion: '80 min',
      descripcion: 'Retiro seguro del esmalte anterior y nueva aplicación',
    },
  ],
  diasDisponibles: [...DEFAULT_OPEN_DAYS],
  horarios: ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00'],
};

export const SERVICE_ICONS = [
  'ti-sparkles',
  'ti-droplet',
  'ti-wand',
  'ti-palette',
  'ti-heart',
  'ti-refresh',
];
