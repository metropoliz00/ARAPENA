import type { AppState, IndicatorItem, JenisBelanja, StandarNasionalKode } from '../types/arapena';
import { STANDAR_NASIONAL_LIST } from '../data/dictionaries';
import { detectStandarFromText, resolveStandarKode } from './excelUtils';

export interface DokumenStats {
  indicators: {
    total: number;
    avgNum: number;
    avgStr: string;
    baikCount: number;
    sedangCount: number;
    kurangCount: number;
    baikPct: string;
    sedangPct: string;
    kurangPct: string;
    naikCount: number;
    turunCount: number;
    tetapCount: number;
    topIndicators: IndicatorItem[];
    priorityIndicators: IndicatorItem[];
  };
  benahi: {
    total: number;
    tinggiCount: number;
    sedangCount: number;
    rendahCount: number;
    tinggiPct: string;
    sedangPct: string;
    rendahPct: string;
    direncanakanCount: number;
    berjalanCount: number;
    selesaiCount: number;
    snpCoverageCount: number;
    snpCoverageNames: string[];
  };
  rkjm: {
    total: number;
    count25: number;
    count26: number;
    count27: number;
    count28: number;
    avgTarget25: string;
    avgTarget26: string;
    avgTarget27: string;
    avgTarget28: string;
  };
  rkjp: {
    total: number;
    berbiayaCount: number;
    nonBiayaCount: number;
    berbiayaPct: string;
    nonBiayaPct: string;
  };
  rkt: {
    total: number;
    berbiayaCount: number;
    nonBiayaCount: number;
    berbiayaPct: string;
    nonBiayaPct: string;
    uniqueArkasCodes: number;
    snpCoverageCount: number;
    snpCoverageNames: string[];
    sumberDataNames: string[];
  };
  arkas: {
    totalRows: number;
    totalArkas: number;
    byJenis: Array<{
      jenis: JenisBelanja;
      count: number;
      total: number;
      pctNum: number;
      pctStr: string;
    }>;
    bySumberDana: Array<{
      sumber: string;
      count: number;
      total: number;
      pctStr: string;
    }>;
    byStandar: Array<{
      kode: StandarNasionalKode;
      singkat: string;
      nama: string;
      count: number;
      total: number;
      pctNum: number;
      pctStr: string;
    }>;
    paguTotal: number;
    selisihPagu: number;
    serapanPct: string;
    dominantJenis: string;
  };
}

export function formatPctId(part: number, whole: number): string {
  if (!whole || whole <= 0) return '0%';
  const val = (part / whole) * 100;
  return `${val.toLocaleString('id-ID', {
    minimumFractionDigits: val % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  })}%`;
}

export function formatListId(items: string[]): string {
  const clean = items.map((s) => s.trim()).filter(Boolean);
  if (clean.length === 0) return '-';
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} dan ${clean[1]}`;
  return `${clean.slice(0, -1).join(', ')}, serta ${clean[clean.length - 1]}`;
}

export function buildDokumenStats(state: AppState): DokumenStats {
  const { indicators, laporanRapor, benahi, rkjm, rkjp, rkt, arkas, bospConfig } = state;

  const indTotal = indicators.length;
  const avgNum = indTotal
    ? indicators.reduce((sum, item) => sum + (Number(item.skor) || 0), 0) / indTotal
    : 0;
  const baikCount = indicators.filter((i) => i.status === 'Baik').length;
  const sedangCount = indicators.filter((i) => i.status === 'Sedang').length;
  const kurangCount = indicators.filter((i) => i.status === 'Kurang').length;

  const trendPool = laporanRapor && laporanRapor.length > 0 ? laporanRapor : indicators;
  const naikCount = trendPool.filter((i) => i.arahPerubahan === 'naik').length;
  const turunCount = trendPool.filter((i) => i.arahPerubahan === 'turun').length;
  const tetapCount = trendPool.filter((i) => i.arahPerubahan === 'tetap').length;

  const sortedDesc = [...indicators].sort((a, b) => (Number(b.skor) || 0) - (Number(a.skor) || 0));
  const topIndicators = sortedDesc.slice(0, 3);

  const statusRank = (status: string) =>
    status === 'Kurang' ? 0 : status === 'Sedang' ? 1 : 2;
  const priorityIndicators = [...indicators]
    .sort((a, b) => {
      const rankDiff = statusRank(a.status) - statusRank(b.status);
      if (rankDiff !== 0) return rankDiff;
      return (Number(a.skor) || 0) - (Number(b.skor) || 0);
    })
    .slice(0, 3);

  const benahiSnpSet = new Set<string>();
  benahi.forEach((b) => {
    const std =
      b.standarKode ||
      detectStandarFromText(`${b.selectedInspirasi || b.inspirasi} ${b.program} ${b.indikator}`);
    if (std) benahiSnpSet.add(std);
  });
  const benahiSnpNames = Array.from(benahiSnpSet)
    .sort()
    .map((kode) => {
      const found = STANDAR_NASIONAL_LIST.find((s) => s.kode === kode);
      return found ? `Standar ${found.singkat}` : `SNP ${kode}`;
    });

  const avgPct = (vals: number[]) => {
    if (!vals.length) return '-';
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return `${avg.toLocaleString('id-ID', {
      minimumFractionDigits: avg % 1 === 0 ? 0 : 1,
      maximumFractionDigits: 1,
    })}%`;
  };

  const rkjpList = rkjp || [];
  const rkjpBerbiaya = rkjpList.filter((r) => r.biaya === 'Ya').length;
  const rkjpNonBiaya = Math.max(0, rkjpList.length - rkjpBerbiaya);
  const rktBerbiaya = rkt.filter((r) => r.biaya === 'Ya').length;
  const rktNonBiaya = Math.max(0, rkt.length - rktBerbiaya);
  const uniqueArkasCodes = new Set(
    rkt.filter((r) => r.biaya === 'Ya' && r.kodeArkas?.trim()).map((r) => r.kodeArkas.trim())
  ).size;

  const snpSet = new Set<string>();
  const sumberDataSet = new Set<string>();
  rkt.forEach((r) => {
    if (r.standarKode) snpSet.add(r.standarKode);
    const rawSd = (r.sumberData ?? '').replace(/\bANBK\b/gi, 'TKA').trim();
    if (rawSd && rawSd !== '-') {
      rawSd
        .split(/[,;\n]+/)
        .map((p) => p.trim())
        .filter((p) => p && p !== '-')
        .forEach((p) => sumberDataSet.add(p));
    }
  });
  const snpCoverageNames = Array.from(snpSet)
    .sort()
    .map((kode) => {
      const found = STANDAR_NASIONAL_LIST.find((s) => s.kode === kode);
      return found ? `Standar ${found.singkat}` : `SNP ${kode}`;
    });
  const sumberDataNames = Array.from(sumberDataSet).slice(0, 5);

  const jenisOrder: JenisBelanja[] = ['Jasa', 'Modal', 'Pegawai'];
  const jenisTotals = new Map<JenisBelanja, { count: number; total: number }>();
  jenisOrder.forEach((j) => jenisTotals.set(j, { count: 0, total: 0 }));

  const sumberMap = new Map<string, { count: number; total: number }>();
  const standarMap = new Map<StandarNasionalKode, { count: number; total: number }>();

  let totalArkas = 0;
  arkas.forEach((item) => {
    const rowTotal = (Number(item.volume) || 0) * (Number(item.harga) || 0);
    totalArkas += rowTotal;

    const jenisKey: JenisBelanja =
      item.jenisBelanja === 'Modal' || item.jenisBelanja === 'Pegawai'
        ? item.jenisBelanja
        : 'Jasa';
    const prevJenis = jenisTotals.get(jenisKey) || { count: 0, total: 0 };
    jenisTotals.set(jenisKey, {
      count: prevJenis.count + 1,
      total: prevJenis.total + rowTotal,
    });

    const sumberKey = (item.sumberDana || 'BOSP Reguler').trim() || 'BOSP Reguler';
    const prevSumber = sumberMap.get(sumberKey) || { count: 0, total: 0 };
    sumberMap.set(sumberKey, {
      count: prevSumber.count + 1,
      total: prevSumber.total + rowTotal,
    });

    const stdKode = resolveStandarKode(item.standarKode, item.kodeArkas, item.uraian);
    const prevStd = standarMap.get(stdKode) || { count: 0, total: 0 };
    standarMap.set(stdKode, {
      count: prevStd.count + 1,
      total: prevStd.total + rowTotal,
    });
  });

  const byJenis = jenisOrder.map((jenis) => {
    const entry = jenisTotals.get(jenis) || { count: 0, total: 0 };
    const pctNum = totalArkas > 0 ? (entry.total / totalArkas) * 100 : 0;
    return {
      jenis,
      count: entry.count,
      total: entry.total,
      pctNum,
      pctStr: formatPctId(entry.total, totalArkas),
    };
  });

  const dominantEntry = [...byJenis].sort((a, b) => b.total - a.total)[0];
  const dominantJenis =
    dominantEntry && dominantEntry.total > 0 ? `Belanja ${dominantEntry.jenis}` : '-';

  const bySumberDana = Array.from(sumberMap.entries())
    .map(([sumber, entry]) => ({
      sumber,
      count: entry.count,
      total: entry.total,
      pctStr: formatPctId(entry.total, totalArkas),
    }))
    .sort((a, b) => b.total - a.total);

  const byStandar = Array.from(standarMap.entries())
    .map(([kode, entry]) => {
      const info = STANDAR_NASIONAL_LIST.find((s) => s.kode === kode);
      return {
        kode,
        singkat: info ? info.singkat : kode,
        nama: info ? info.nama : `Standar Nasional ${kode}`,
        count: entry.count,
        total: entry.total,
        pctNum: totalArkas > 0 ? (entry.total / totalArkas) * 100 : 0,
        pctStr: formatPctId(entry.total, totalArkas),
      };
    })
    .sort((a, b) => b.total - a.total);

  const paguTotal = Number(bospConfig?.paguTotal) || 0;
  const selisihPagu = paguTotal > 0 ? paguTotal - totalArkas : 0;

  return {
    indicators: {
      total: indTotal,
      avgNum,
      avgStr: avgNum.toLocaleString('id-ID', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
      baikCount,
      sedangCount,
      kurangCount,
      baikPct: formatPctId(baikCount, indTotal),
      sedangPct: formatPctId(sedangCount, indTotal),
      kurangPct: formatPctId(kurangCount, indTotal),
      naikCount,
      turunCount,
      tetapCount,
      topIndicators,
      priorityIndicators,
    },
    benahi: {
      total: benahi.length,
      tinggiCount: benahi.filter((b) => b.prioritas === 'Tinggi').length,
      sedangCount: benahi.filter((b) => b.prioritas === 'Sedang').length,
      rendahCount: benahi.filter((b) => b.prioritas === 'Rendah').length,
      tinggiPct: formatPctId(
        benahi.filter((b) => b.prioritas === 'Tinggi').length,
        benahi.length
      ),
      sedangPct: formatPctId(
        benahi.filter((b) => b.prioritas === 'Sedang').length,
        benahi.length
      ),
      rendahPct: formatPctId(
        benahi.filter((b) => b.prioritas === 'Rendah').length,
        benahi.length
      ),
      direncanakanCount: benahi.filter((b) => b.status === 'Direncanakan').length,
      berjalanCount: benahi.filter((b) => b.status === 'Berjalan').length,
      selesaiCount: benahi.filter((b) => b.status === 'Selesai').length,
      snpCoverageCount: benahiSnpSet.size,
      snpCoverageNames: benahiSnpNames,
    },
    rkjm: {
      total: rkjm.length,
      count25: rkjm.filter((r) => r.y25).length,
      count26: rkjm.filter((r) => r.y26).length,
      count27: rkjm.filter((r) => r.y27).length,
      count28: rkjm.filter((r) => r.y28).length,
      avgTarget25: avgPct(rkjm.filter((r) => r.y25).map((r) => Number(r.p25) || 0)),
      avgTarget26: avgPct(rkjm.filter((r) => r.y26).map((r) => Number(r.p26) || 0)),
      avgTarget27: avgPct(rkjm.filter((r) => r.y27).map((r) => Number(r.p27) || 0)),
      avgTarget28: avgPct(rkjm.filter((r) => r.y28).map((r) => Number(r.p28) || 0)),
    },
    rkjp: {
      total: rkjpList.length,
      berbiayaCount: rkjpBerbiaya,
      nonBiayaCount: rkjpNonBiaya,
      berbiayaPct: formatPctId(rkjpBerbiaya, rkjpList.length),
      nonBiayaPct: formatPctId(rkjpNonBiaya, rkjpList.length),
    },
    rkt: {
      total: rkt.length,
      berbiayaCount: rktBerbiaya,
      nonBiayaCount: rktNonBiaya,
      berbiayaPct: formatPctId(rktBerbiaya, rkt.length),
      nonBiayaPct: formatPctId(rktNonBiaya, rkt.length),
      uniqueArkasCodes,
      snpCoverageCount: snpSet.size,
      snpCoverageNames,
      sumberDataNames,
    },
    arkas: {
      totalRows: arkas.length,
      totalArkas,
      byJenis,
      bySumberDana,
      byStandar,
      paguTotal,
      selisihPagu,
      serapanPct: paguTotal > 0 ? formatPctId(totalArkas, paguTotal) : '0%',
      dominantJenis,
    },
  };
}
