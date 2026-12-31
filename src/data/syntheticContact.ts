// Generated contact and identity fields (SYNTHETIC, obviously fake by format). Real values from the database export
// are never imported: scripts/import-investors.ts drops them. Every value here is derived from the account ID with a
// hash (no PRNG), so nothing else in the dataset moves, and the formats cannot belong to a real person:
//   email  <id>@example.invalid           (.invalid is a reserved top-level domain)
//   phone  +60 0-555x xxxx                 (no Malaysian number starts with 0 after the country code)
//   IC     SYN-YYMMDD-NNNN                 (not a valid MyKad format)
//   street No. n, Jalan Contoh m           ("contoh" = "example")
import { AS_OF } from './asOf';
import type { CsvPerson } from './csvPeople';

export interface SyntheticContact {
  title: string;
  email: string;
  phoneCountry: string;
  phone: string;
  dateOfBirth: string; // ISO date
  age: number | null;
  ic: string;
  residentialAddress: string;
  postcode: string;
  city: string;
  address: string;
  taxResident: string;
}

const hash = (id: string, salt: number) => {
  let h = 2166136261 ^ salt;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
};

const CITIES: Record<string, [string, string][]> = {
  Johor: [['Johor Bahru', '80000'], ['Batu Pahat', '83000'], ['Muar', '84000']],
  Penang: [['George Town', '10200'], ['Bayan Lepas', '11900'], ['Butterworth', '12000']],
  'Kuala Lumpur': [['Kuala Lumpur', '50450'], ['Kuala Lumpur', '59200'], ['Kuala Lumpur', '55100']],
  Selangor: [['Petaling Jaya', '46000'], ['Shah Alam', '40000'], ['Subang Jaya', '47500']],
};

/** Youngest and oldest age in each exported age group. */
const AGES: Record<string, [number, number]> = { '18-29': [21, 29], '30-39': [30, 39], '40-49': [40, 49], '50-59': [50, 59], '60 and above': [60, 74] };

export function syntheticContact(p: CsvPerson): SyntheticContact {
  const h = (s: number) => hash(p.id, s);
  const band = AGES[p.profile.ageGroup];
  const year = Number(AS_OF.slice(0, 4));
  let dateOfBirth = '';
  let age: number | null = null;
  if (band) {
    age = band[0] + (h(1) % (band[1] - band[0] + 1));
    const month = 1 + (h(2) % 12);
    const day = 1 + (h(3) % 28);
    // Birthday already passed this year (31 Dec), so birth year = year - age.
    dateOfBirth = `${year - age}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  const yymmdd = dateOfBirth ? dateOfBirth.slice(2).replace(/-/g, '') : '000000';
  const cities = CITIES[p.profile.state];
  const [city, postcode] = cities ? cities[h(4) % cities.length] : ['', ''];
  const street = `No. ${1 + (h(5) % 98)}, Jalan Contoh ${1 + (h(6) % 20)}`;
  const residentialAddress = city ? `${street}, ${postcode} ${city}` : street;
  return {
    title: p.profile.gender === 'Male' ? 'Mr' : p.profile.gender === 'Female' ? 'Ms' : '',
    email: `${p.id}@example.invalid`,
    phoneCountry: '+60',
    phone: `0-555${h(7) % 10} ${String(h(8) % 10000).padStart(4, '0')}`,
    dateOfBirth,
    age,
    ic: `SYN-${yymmdd}-${String(h(9) % 10000).padStart(4, '0')}`,
    residentialAddress,
    postcode,
    city,
    address: residentialAddress,
    taxResident: p.profile.residence === 'MY' || p.profile.residence === '' ? 'Yes' : 'No',
  };
}
