import type { SchoolProfile } from '../types/arapena';

export function getMissingSchoolFields(school: SchoolProfile): string[] {
  const missing: string[] = [];
  if (!school.name?.trim()) missing.push('Nama Sekolah');
  if (!school.npsn?.trim()) missing.push('NPSN');
  if (!school.kec?.trim()) missing.push('Kecamatan');
  if (!school.kab?.trim()) missing.push('Kabupaten / Kota');
  if (!school.prov?.trim()) missing.push('Provinsi');
  if (!school.kepsek?.trim()) missing.push('Nama Kepala Sekolah');
  if (!school.komite?.trim()) missing.push('Nama Ketua Komite Sekolah');
  return missing;
}

export function isSchoolProfileComplete(school: SchoolProfile): boolean {
  return getMissingSchoolFields(school).length === 0;
}
