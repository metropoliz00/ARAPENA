import type {
  ArkasItem,
  BospConfig,
  JenisBelanja,
  KamusArkasItem,
  KamusBarangItem,
  RktItem,
} from '../types/arapena';
import {
  findKamusArkas,
  findKamusBarangByArkas,
  findKamusBarangByKode,
  resolveStandarKode,
} from './excelUtils';

function pickVolumeAndUnitHarga(
  targetAmount: number,
  refUnitPrice: number
): { volume: number; harga: number } {
  const target = Math.max(0, Math.round(targetAmount));
  if (target <= 0) return { volume: 1, harga: 0 };

  const unit = refUnitPrice > 0 ? Math.round(refUnitPrice) : target;
  if (target <= unit) {
    return { volume: 1, harga: target };
  }

  const idealVol = Math.max(1, Math.round(target / unit));
  const candidates = new Set<number>([1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 24, 25, 30, 40, 50, 100]);

  const minSearch = Math.max(1, idealVol - 40);
  const maxSearch = idealVol + 40;
  for (let v = minSearch; v <= maxSearch; v++) {
    candidates.add(v);
  }

  let bestVol = 1;
  let bestDiff = Math.abs(target - unit);

  for (const v of candidates) {
    if (v >= 1 && target % v === 0) {
      const h = target / v;
      const diff = Math.abs(h - unit);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestVol = v;
      }
    }
  }

  return {
    volume: bestVol,
    harga: Math.round(target / bestVol),
  };
}

function buildDefaultPos(
  jenis: JenisBelanja,
  idSeed: number,
  kamusBarang: KamusBarangItem[]
): ArkasItem {
  if (jenis === 'Modal') {
    const ref =
      kamusBarang.find((b) => b.kodeArkas === '05.02.05') ||
      kamusBarang.find((b) => b.jenis === 'Modal');
    const kodeArkas = ref?.kodeArkas || '05.02.05';
    return {
      id: idSeed,
      standarKode: resolveStandarKode(undefined, kodeArkas),
      kodeArkas,
      kegiatan: 'Pengembangan Perpustakaan & Buku Referensi',
      penjelasan: 'Pengadaan koleksi buku pengayaan dan referensi pembelajaran (Belanja Modal)',
      kegiatanArkas: 'Pengembangan Perpustakaan',
      kodeBarang: ref?.kodeBarang || '5.2.05.01.01.0003',
      rekeningBelanja: ref?.rekeningBelanja || 'Belanja Modal Buku Umum / Pengayaan & Referensi',
      sumberDana: 'BOSP Reguler',
      jenisBelanja: 'Modal',
      uraian: ref?.namaBarang || 'Pengadaan Buku Pengayaan, Referensi, & Fiksi Perpustakaan',
      bulan: 'Januari',
      volume: 1,
      satuan: ref?.satuan || 'Eksemplar',
      harga: ref?.harga || 65000,
    };
  }

  if (jenis === 'Pegawai') {
    const ref =
      kamusBarang.find((b) => b.kodeArkas === '07.12.01') ||
      kamusBarang.find((b) => b.jenis === 'Pegawai');
    const kodeArkas = ref?.kodeArkas || '07.12.01';
    return {
      id: idSeed,
      standarKode: resolveStandarKode(undefined, kodeArkas),
      kodeArkas,
      kegiatan: 'Pembayaran Honorarium Pendidik / Tenaga Kependidikan',
      penjelasan: 'Honorarium bulanan guru/tendik non-ASN sesuai ketentuan pemerintah',
      kegiatanArkas: 'Pembayaran Honor',
      kodeBarang: ref?.kodeBarang || '5.1.02.02.01.0014',
      rekeningBelanja: ref?.rekeningBelanja || 'Belanja Jasa Tenaga Pendidikan (Honorarium Guru Non-ASN)',
      sumberDana: 'BOSP Reguler',
      jenisBelanja: 'Pegawai',
      uraian: ref?.namaBarang || 'Pembayaran Honorarium Guru / Pendidik Non-ASN',
      bulan: 'Jan - Des',
      volume: 12,
      satuan: ref?.satuan || 'OB',
      harga: ref?.harga || 1000000,
    };
  }

  const ref =
    kamusBarang.find((b) => b.kodeArkas === '06.05.08') ||
    kamusBarang.find((b) => b.jenis === 'Jasa');
  const kodeArkas = ref?.kodeArkas || '06.05.08';
  return {
    id: idSeed,
    standarKode: resolveStandarKode(undefined, kodeArkas),
    kodeArkas,
    kegiatan: 'Operasional Pembelajaran & Administrasi Sekolah',
    penjelasan: 'Pengadaan alat tulis kantor dan bahan habis pakai penunjang pembelajaran',
    kegiatanArkas: 'Administrasi kegiatan sekolah',
    kodeBarang: ref?.kodeBarang || '5.1.02.01.01.0024',
    rekeningBelanja: ref?.rekeningBelanja || 'Belanja Alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor',
    sumberDana: 'BOSP Reguler',
    jenisBelanja: 'Jasa',
    uraian: ref?.namaBarang || 'Alat Tulis Kantor (ATK)',
    bulan: 'Januari',
    volume: 1,
    satuan: ref?.satuan || 'Paket',
    harga: ref?.harga || 250000,
  };
}

export interface DistributeBospParams {
  items: ArkasItem[];
  rkt: RktItem[];
  bospConfig: BospConfig;
  kamusArkas: KamusArkasItem[];
  kamusBarang: KamusBarangItem[];
}

export interface DistributeBospResult {
  items: ArkasItem[];
  paguUsed: number;
  totalAllocated: number;
  pulledFromRktCount: number;
  addedDefaultPosCount: number;
}

export function fillReferencePricesOnly(
  items: ArkasItem[],
  kamusBarang: KamusBarangItem[]
): ArkasItem[] {
  return items.map((a) => {
    const matched =
      findKamusBarangByKode(a.kodeBarang || '', kamusBarang) ||
      findKamusBarangByArkas(a.kodeArkas || '', kamusBarang);
    const curHarga = Number(a.harga) || 0;
    return {
      ...a,
      kodeBarang: a.kodeBarang || matched?.kodeBarang || '',
      satuan:
        a.satuan && a.satuan !== 'Paket'
          ? a.satuan
          : matched?.satuan || a.satuan || 'Paket',
      harga: curHarga > 0 ? curHarga : matched?.harga || 65000,
    };
  });
}

export function distributeBospBudget({
  items,
  rkt,
  bospConfig,
  kamusArkas,
  kamusBarang,
}: DistributeBospParams): DistributeBospResult {
  let working: ArkasItem[] = items.map((i) => ({ ...i }));
  let pulledFromRktCount = 0;
  let addedDefaultPosCount = 0;

  // 1. Jika ARKAS masih kosong dan RKT punya kegiatan berbiaya, tarik otomatis ke ARKAS
  if (working.length === 0) {
    const rktBerbiaya = rkt.filter((r) => r.biaya === 'Ya');
    if (rktBerbiaya.length > 0) {
      working = rktBerbiaya.map((r, idx) => {
        const kodeArkas = r.kodeArkas || '05.02.05';
        const ref = findKamusArkas(kodeArkas, kamusArkas);
        const refBarang = findKamusBarangByArkas(kodeArkas, kamusBarang);
        return {
          id: Date.now() + idx * 13,
          standarKode: resolveStandarKode(r.standarKode, kodeArkas, r.kegiatan),
          kodeArkas,
          kegiatan: r.kegiatan,
          penjelasan: r.penjelasan,
          kegiatanArkas: ref?.komponen || 'Pengembangan Perpustakaan',
          kodeBarang: ref?.kodeBarang || refBarang?.kodeBarang || '',
          rekeningBelanja: refBarang?.rekeningBelanja || refBarang?.namaBarang || '',
          sumberDana: r.sumberDana || 'BOSP Reguler',
          jenisBelanja: ref?.jenis || refBarang?.jenis || 'Jasa',
          uraian: ref?.uraian || refBarang?.namaBarang || r.kegiatan,
          bulan: 'Januari',
          volume: 1,
          satuan: ref?.satuan || refBarang?.satuan || 'Paket',
          harga: ref?.harga || refBarang?.harga || 65000,
        };
      });
      pulledFromRktCount = working.length;
    }
  }

  // 2. Pastikan kodeBarang & harga referensi terisi lebih dulu
  working = fillReferencePricesOnly(working, kamusBarang);

  // 3. Tentukan Pagu Total
  let paguTotal = Math.max(0, Math.round(Number(bospConfig.paguTotal) || 0));
  if (paguTotal <= 0 && bospConfig.jumlahSiswa > 0 && bospConfig.satuanBiaya > 0) {
    paguTotal = Math.round(bospConfig.jumlahSiswa * bospConfig.satuanBiaya);
  }

  // Jika pagu masih 0, cukup kembalikan item yang sudah terisi harga referensinya
  if (paguTotal <= 0) {
    if (working.length === 0) {
      working = [
        buildDefaultPos('Jasa', Date.now() + 1, kamusBarang),
        buildDefaultPos('Modal', Date.now() + 2, kamusBarang),
        buildDefaultPos('Pegawai', Date.now() + 3, kamusBarang),
      ];
      addedDefaultPosCount = 3;
    }
    const totalAllocated = working.reduce(
      (s, a) => s + (Number(a.volume) || 0) * (Number(a.harga) || 0),
      0
    );
    return {
      items: working,
      paguUsed: 0,
      totalAllocated,
      pulledFromRktCount,
      addedDefaultPosCount,
    };
  }

  // 4. Hitung pagu per jenis belanja agar totalnya PASTI 100% dari paguTotal
  let pJasa = Math.max(0, Number(bospConfig.persenJasa) || 0);
  let pModal = Math.max(0, Number(bospConfig.persenModal) || 0);
  let pPegawai = Math.max(0, Number(bospConfig.persenPegawai) || 0);
  const rawTotalPct = pJasa + pModal + pPegawai;

  if (rawTotalPct <= 0) {
    pJasa = 60;
    pModal = 20;
    pPegawai = 20;
  } else if (rawTotalPct < 100) {
    pJasa += 100 - rawTotalPct;
  } else if (rawTotalPct > 100) {
    const scale = 100 / rawTotalPct;
    pJasa *= scale;
    pModal *= scale;
    pPegawai *= scale;
  }

  let paguModal = Math.round((paguTotal * pModal) / 100);
  let paguPegawai = Math.round((paguTotal * pPegawai) / 100);
  if (paguModal + paguPegawai > paguTotal) {
    paguPegawai = Math.max(0, paguTotal - paguModal);
  }
  let paguJasa = Math.max(0, paguTotal - paguModal - paguPegawai);

  if (pJasa <= 0 && paguJasa > 0) {
    if (pModal >= pPegawai) {
      paguModal += paguJasa;
    } else {
      paguPegawai += paguJasa;
    }
    paguJasa = 0;
  }

  const categoryTargets: Array<{ jenis: JenisBelanja; target: number }> = [
    { jenis: 'Jasa', target: paguJasa },
    { jenis: 'Modal', target: paguModal },
    { jenis: 'Pegawai', target: paguPegawai },
  ];

  // 5. Pastikan setiap pos dengan pagu > 0 minimal memiliki 1 baris kegiatan
  let seedOffset = 100;
  for (const { jenis, target } of categoryTargets) {
    if (target > 0 && !working.some((a) => a.jenisBelanja === jenis)) {
      working.push(buildDefaultPos(jenis, Date.now() + seedOffset++, kamusBarang));
      addedDefaultPosCount++;
    }
  }

  // 6. Distribusikan anggaran secara proporsional & presisi ke setiap pos dalam masing-masing jenis belanja
  for (const { jenis, target } of categoryTargets) {
    const indices = working
      .map((item, idx) => (item.jenisBelanja === jenis ? idx : -1))
      .filter((idx) => idx !== -1);

    if (!indices.length) continue;

    if (target <= 0) {
      for (const idx of indices) {
        working[idx] = { ...working[idx], volume: 0, harga: 0 };
      }
      continue;
    }

    const weights = indices.map((rowIdx) => {
      const cur = working[rowIdx];
      const matched =
        findKamusBarangByKode(cur.kodeBarang || '', kamusBarang) ||
        findKamusBarangByArkas(cur.kodeArkas || '', kamusBarang);
      const refPrice = matched?.harga || (Number(cur.harga) > 0 ? Number(cur.harga) : 100000);
      const curTotal = (Number(cur.volume) || 0) * (Number(cur.harga) || 0);
      return Math.max(1000, curTotal > 0 ? curTotal : Math.max(1, Number(cur.volume) || 1) * refPrice);
    });
    const weightSum = weights.reduce((s, w) => s + w, 0);

    let allocatedSoFar = 0;
    indices.forEach((rowIdx, posInCat) => {
      const isLast = posInCat === indices.length - 1;
      let rowTarget: number;
      if (isLast) {
        rowTarget = Math.max(0, target - allocatedSoFar);
      } else {
        const rawShare =
          weightSum > 0
            ? Math.floor((target * weights[posInCat]) / weightSum)
            : Math.floor(target / indices.length);
        const roundedShare =
          rawShare >= 10000 ? Math.floor(rawShare / 1000) * 1000 : rawShare;
        const maxSafe = Math.max(0, target - allocatedSoFar);
        rowTarget = Math.min(maxSafe, Math.max(0, roundedShare));
      }
      allocatedSoFar += rowTarget;

      const cur = working[rowIdx];
      const matched =
        findKamusBarangByKode(cur.kodeBarang || '', kamusBarang) ||
        findKamusBarangByArkas(cur.kodeArkas || '', kamusBarang);
      const refPrice = matched?.harga || (Number(cur.harga) > 0 ? Number(cur.harga) : 100000);
      const { volume, harga } = pickVolumeAndUnitHarga(rowTarget, refPrice);

      working[rowIdx] = {
        ...cur,
        kodeBarang: cur.kodeBarang || matched?.kodeBarang || '',
        rekeningBelanja:
          cur.rekeningBelanja || matched?.rekeningBelanja || matched?.namaBarang || '',
        satuan: cur.satuan || matched?.satuan || 'Paket',
        volume,
        harga,
      };
    });
  }

  // 7. Pastikan total akhir 100% PAS dengan paguTotal (0 rupiah selisih)
  let totalAllocated = working.reduce(
    (s, a) => s + (Number(a.volume) || 0) * (Number(a.harga) || 0),
    0
  );
  const diff = paguTotal - totalAllocated;
  if (diff !== 0 && working.length > 0) {
    const jIdx = working.findIndex(
      (a) =>
        a.jenisBelanja === 'Jasa' &&
        (Number(a.volume) || 0) * (Number(a.harga) || 0) + diff >= 0
    );
    const fallbackIdx = working.findIndex(
      (a) => (Number(a.volume) || 0) * (Number(a.harga) || 0) + diff >= 0
    );
    const targetIdx = jIdx !== -1 ? jIdx : fallbackIdx;

    if (targetIdx !== -1) {
      const cur = working[targetIdx];
      const nextRowTarget = Math.max(
        0,
        (Number(cur.volume) || 0) * (Number(cur.harga) || 0) + diff
      );
      const { volume, harga } = pickVolumeAndUnitHarga(
        nextRowTarget,
        Number(cur.harga) || 100000
      );
      working[targetIdx] = { ...cur, volume, harga };
      totalAllocated = working.reduce(
        (s, a) => s + (Number(a.volume) || 0) * (Number(a.harga) || 0),
        0
      );
    }
  }

  return {
    items: working,
    paguUsed: paguTotal,
    totalAllocated,
    pulledFromRktCount,
    addedDefaultPosCount,
  };
}
