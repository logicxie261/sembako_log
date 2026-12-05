import type {RecipientRecord} from '../types';

export const SEED_DATE_BASE = 1796432400000;

export const SEED_RECIPIENT_NAMES: readonly string[] = [
  'BU LIA',
  'TINI',
  'ASEP BU ENTIN',
  'PA OPA',
  'ENAH',
  'AGUS RUKMANA',
  'MA POPON',
  'YEYEN',
  'OLAS',
  'RUKMANA',
  'IIS RUKMANA',
  'UPAR',
  'BU TATI',
  'BU ROSI',
  'BU ENING',
  'DENI RUKMANA',
  'BU MASRI',
  'PA SUKANDA',
  'PA BEKTI',
  'BU ANI',
  'BU AI',
  'RENI',
  'EPUL IDA',
  'EMPAT',
  'TITIN',
  'TINA',
  'AGAM',
  'ENENG',
  'AGUS SUBRATA',
  'MIMIN',
  'NURUL',
  'RONI',
  'ASEP YULI',
  'BU INA',
  'BU INI',
  'PA OJING',
  'PA EDIH',
  'BU SITI',
  'BU JEJE',
  'BU RATNA',
  'BU YOYOH',
  'PA ADE ALEX',
  'BU ECIN',
  'BU AMEL',
  'PA AJI',
  'PA DENI',
  'PA DEDE',
  'PA AMIR',
  'PA IAN',
  'BU NUR SITI',
];

export function buildSeedRecords(): RecipientRecord[] {
  return SEED_RECIPIENT_NAMES.map((name, idx) => {
    const ts = SEED_DATE_BASE + idx * 60000;
    return {
      id: `seed_${String(idx + 1).padStart(3, '0')}`,
      name,
      note: '',
      status: 'belum',
      photo: '',
      createdAt: ts,
      updatedAt: ts,
      seeded: true,
    };
  });
}
