import { useEffect, useState } from 'react';
import { Drumstick, Fish, Minus, Plus } from 'lucide-react';
import { CHICKEN_PARTS } from '../constants/domain.js';
import { menuApi } from '../services/api.js';
import { isChickenMenu, isDoriFishMenu, normalizeStockValue } from '../utils/chicken.js';
import { AlertBanner, Badge, Button, Card, Input } from '../components/atoms/index.js';
import { EmptyState } from '../components/molecules/index.js';

export const DEFAULT_DAILY_STOCK = 20;
const MAX_STOCK = 1000000;

// Urutan tampilan potongan ayam pada manajemen stok: Dada, Paha Atas, Paha Bawah, Sayap.
const ORDERED_CHICKEN_PART_VALUES = ['dada', 'pahaAtas', 'pahaBawah', 'sayap'];
export const ORDERED_CHICKEN_PARTS = ORDERED_CHICKEN_PART_VALUES.map((value) =>
  CHICKEN_PARTS.find((part) => part.value === value)
).filter(Boolean);

/** Mengelompokkan menu yang terhubung ke stok potongan ayam dan ikan dori. */
export function partitionStockMenus(menus = []) {
  const chickenMenus = [];
  const doriFishMenus = [];

  for (const menu of menus) {
    if (!menu) continue;
    if (isChickenMenu(menu)) {
      chickenMenus.push(menu);
    } else if (isDoriFishMenu(menu)) {
      doriFishMenus.push(menu);
    }
  }

  return { chickenMenus, doriFishMenus };
}

/** Membentuk state input stok awal dari daftar menu yang aktif di backend/store. */
export function buildStockFormFromMenus(menus = []) {
  const { chickenMenus, doriFishMenus } = partitionStockMenus(menus);
  const form = {};

  for (const part of ORDERED_CHICKEN_PARTS) {
    if (chickenMenus.length === 0) {
      form[part.value] = '0';
    } else {
      const synced = Math.min(
        ...chickenMenus.map((menu) => Math.max(0, Number(menu?.[part.stockField]) || 0))
      );
      form[part.value] = String(synced);
    }
  }

  if (doriFishMenus.length === 0) {
    form.dori = '0';
  } else {
    const syncedDori = Math.min(
      ...doriFishMenus.map((menu) => Math.max(0, Number(menu?.stokUmum) || 0))
    );
    form.dori = String(syncedDori);
  }

  return form;
}

export function buildResetDailyStockForm() {
  return {
    dada: String(DEFAULT_DAILY_STOCK),
    pahaAtas: String(DEFAULT_DAILY_STOCK),
    pahaBawah: String(DEFAULT_DAILY_STOCK),
    sayap: String(DEFAULT_DAILY_STOCK),
    dori: String(DEFAULT_DAILY_STOCK),
  };
}

/** Memvalidasi seluruh input stok ayam dan ikan dori sebelum disimpan. */
export function parseUnifiedStockForm(form = {}, { hasChickenMenus = true, hasDoriMenus = true } = {}) {
  const errors = {};
  const values = {};

  if (hasChickenMenus) {
    for (const part of ORDERED_CHICKEN_PARTS) {
      const label = `Stok ayam ${part.label.toLowerCase()}`;
      try {
        const value = normalizeStockValue(form[part.value], label);
        if (value > MAX_STOCK) {
          errors[part.value] = `${label} maksimal 1.000.000.`;
        } else {
          values[part.stockField] = value;
        }
      } catch (err) {
        errors[part.value] = err.message;
      }
    }
  }

  if (hasDoriMenus) {
    try {
      const doriValue = normalizeStockValue(form.dori, 'Stok ikan dori');
      if (doriValue > MAX_STOCK) {
        errors.dori = 'Stok ikan dori maksimal 1.000.000.';
      } else {
        values.stokUmum = doriValue;
      }
    } catch (err) {
      errors.dori = err.message;
    }
  }

  return { valid: Object.keys(errors).length === 0, errors, values };
}

/** Menyimpan perubahan stok ayam potongan dan ikan dori ke semua menu terkait. */
export async function saveUnifiedStock({ menus = [], form, updateMenu }) {
  const { chickenMenus, doriFishMenus } = partitionStockMenus(menus);
  if (chickenMenus.length === 0 && doriFishMenus.length === 0) {
    return {
      valid: false,
      errors: {},
      error: 'Belum ada menu ayam atau ikan dori yang terhubung untuk diperbarui.',
    };
  }

  const parsed = parseUnifiedStockForm(form, {
    hasChickenMenus: chickenMenus.length > 0,
    hasDoriMenus: doriFishMenus.length > 0,
  });

  if (!parsed.valid) {
    return {
      valid: false,
      errors: parsed.errors,
      error: Object.values(parsed.errors)[0],
    };
  }

  const chickenPatch = Object.fromEntries(
    ORDERED_CHICKEN_PARTS.map((part) => [part.stockField, parsed.values[part.stockField]])
  );

  const updates = [
    ...chickenMenus.map((menu) => updateMenu(menu.id, chickenPatch)),
    ...(doriFishMenus.length > 0
      ? doriFishMenus.map((menu) => updateMenu(menu.id, { stokUmum: parsed.values.stokUmum }))
      : []),
  ];

  await Promise.all(updates);
  return {
    valid: true,
    updatedChickenCount: chickenMenus.length,
    updatedDoriCount: doriFishMenus.length,
    values: parsed.values,
  };
}

function getStockStatusBadge(value) {
  if (value <= 0) {
    return (
      <Badge tone="rose" size="xs" bordered={false}>
        Habis
      </Badge>
    );
  }
  if (value <= 5) {
    return (
      <Badge tone="amber" size="xs" bordered={false}>
        Menipis
      </Badge>
    );
  }
  return (
    <Badge tone="emerald" size="xs" bordered={false}>
      Aman
    </Badge>
  );
}

function StockControlRow({
  id,
  title,
  subtitle,
  emptySubtitle = 'Stok kosong di pembeli',
  icon: Icon = null,
  rawValue,
  error = '',
  disabled = false,
  onChange,
  onStep,
}) {
  const numericValue = Math.max(0, Number.parseInt(rawValue, 10) || 0);
  const isZero = numericValue === 0;

  return (
    <div
      className={`rounded-2xl border border-[#E7DFD3] px-3.5 py-3 sm:px-4 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        isZero ? 'bg-[#FAF7F2]' : 'bg-white'
      }`}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {Icon && <Icon className="w-4 h-4 text-[#1F1915] shrink-0" aria-hidden="true" />}
          <span
            className={`font-bold text-sm sm:text-base ${
              isZero ? 'text-[#6B5E54]' : 'text-[#1F1915]'
            }`}
          >
            {title}
          </span>
          {getStockStatusBadge(numericValue)}
        </div>
        <p className="text-xs text-[#6B5E54] mt-0.5">{isZero ? emptySubtitle : subtitle}</p>
        {error && (
          <p id={`${id}-error`} className="text-xs text-rose-700 mt-1">
            {error}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={`Kurangi stok ${title}`}
          disabled={disabled || isZero}
          onClick={() => onStep(-1)}
        >
          <Minus className="w-4 h-4" aria-hidden="true" />
        </Button>

        <label htmlFor={id} className="sr-only">
          Stok {title}
        </label>
        <Input
          id={id}
          type="number"
          min="0"
          step="1"
          value={rawValue}
          error={error}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className={`w-20 text-center font-bold tabular-nums ${
            isZero ? 'text-rose-700' : 'text-[#1F1915]'
          }`}
        />

        <Button
          type="button"
          variant="step-accent"
          size="icon"
          aria-label={`Tambah stok ${title}`}
          disabled={disabled}
          onClick={() => onStep(1)}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

export default function StockManagementPage({ initialMenus = null } = {}) {
  const [menus, setMenus] = useState(initialMenus || []);
  const [loading, setLoading] = useState(initialMenus === null);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [form, setForm] = useState(() => buildStockFormFromMenus(initialMenus || []));
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ tone: 'success', message: '' });
  const [actionError, setActionError] = useState('');

  async function refreshMenus({ showLoading = true } = {}) {
    if (showLoading) setLoading(true);
    setLoadError('');
    try {
      const list = await menuApi.list();
      setMenus(list);
      setForm(buildStockFormFromMenus(list));
    } catch (err) {
      setLoadError(err.message || 'Data stok menu gagal dimuat.');
    } finally {
      if (showLoading) setLoading(false);
    }
  }

  useEffect(() => {
    if (initialMenus === null) {
      refreshMenus({ showLoading: true });
    }
  }, [initialMenus]);

  const { chickenMenus, doriFishMenus } = partitionStockMenus(menus);
  const fishSlotCount = doriFishMenus.length > 0 ? 1 : 0;
  const totalStockItems = ORDERED_CHICKEN_PARTS.length + fishSlotCount;

  const totalReadyStock =
    ORDERED_CHICKEN_PARTS.reduce(
      (sum, part) => sum + Math.max(0, Number.parseInt(form[part.value], 10) || 0),
      0
    ) + (doriFishMenus.length > 0 ? Math.max(0, Number.parseInt(form.dori, 10) || 0) : 0);

  function updateField(key, nextValue) {
    setForm((prev) => ({ ...prev, [key]: nextValue }));
    setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    setActionError('');
    if (feedback.message) setFeedback({ tone: 'success', message: '' });
  }

  function stepField(key, delta) {
    const current = Math.max(0, Number.parseInt(form[key], 10) || 0);
    updateField(key, String(Math.max(0, current + delta)));
  }

  function handleResetDailyStock() {
    setForm(buildResetDailyStockForm());
    setFieldErrors({});
    setActionError('');
    setFeedback({
      tone: 'warning',
      message: `Stok harian disiapkan ke ${DEFAULT_DAILY_STOCK} per item. Klik Simpan Stok untuk memperbarui menu pembeli.`,
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    setActionError('');
    setFeedback({ tone: 'success', message: '' });
    setFieldErrors({});
    setSaving(true);
    try {
      const result = await saveUnifiedStock({
        menus,
        form,
        updateMenu: menuApi.update,
      });
      if (!result.valid) {
        setFieldErrors(result.errors);
        setActionError(result.error);
        return;
      }
      await refreshMenus({ showLoading: false });
      setFeedback({
        tone: 'success',
        message: 'Stok ayam dan ikan dori berhasil disimpan dan tersinkron ke menu pembeli.',
      });
    } catch (err) {
      setActionError(err.message || 'Gagal menyimpan perubahan stok.');
    } finally {
      setSaving(false);
    }
  }

  const tabs = [
    { id: 'all', label: `Semua (${totalStockItems})` },
    { id: 'chicken', label: `Ayam (${ORDERED_CHICKEN_PARTS.length})` },
    { id: 'fish', label: 'Ikan (Dori)' },
  ];

  const showChicken = activeTab === 'all' || activeTab === 'chicken';
  const showFish = activeTab === 'all' || activeTab === 'fish';

  return (
    <div className="max-w-2xl mx-auto">
      <Card as="section" padding="lg" className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1F1915]">
              Manajemen Stok Ayam &amp; Ikan
            </h1>
            <p className="text-xs sm:text-sm text-[#6B5E54] mt-1">
              Total <span className="font-semibold tabular-nums">{totalReadyStock}</span> porsi siap
              {' '}• Terhubung ke menu pembeli
            </p>
          </div>
          <Badge tone="emerald" size="md">
            Aktif Sinkron
          </Badge>
        </div>

        <div
          role="group"
          aria-label="Filter jenis stok"
          className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#E7DFD3] bg-[#FAF7F2] p-1"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <Button
                key={tab.id}
                type="button"
                variant={isActive ? 'tab-active' : 'tab-idle'}
                size="none"
                aria-pressed={isActive}
                onClick={() => setActiveTab(tab.id)}
                className="px-2 sm:px-3 py-2 text-xs sm:text-sm"
              >
                {tab.label}
              </Button>
            );
          })}
        </div>

        {feedback.message && (
          <AlertBanner tone={feedback.tone} message={feedback.message} size="sm" />
        )}
        {actionError && <AlertBanner tone="error" message={actionError} size="sm" />}

        {loading ? (
          <p role="status" className="text-sm text-[#6B5E54] py-4">
            Memuat data stok menu...
          </p>
        ) : loadError && menus.length === 0 ? (
          <AlertBanner size="sm">
            <p>{loadError}</p>
            <Button variant="primary" size="sm" className="mt-3" onClick={() => refreshMenus()}>
              Coba Lagi
            </Button>
          </AlertBanner>
        ) : (
          <form onSubmit={handleSave} className="space-y-5" noValidate>
            {showChicken && (
              <section aria-labelledby="heading-chicken-stock" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Drumstick className="w-5 h-5 text-[#C84B24]" aria-hidden="true" />
                    <h2 id="heading-chicken-stock" className="font-bold text-base text-[#1F1915]">
                      Stok Potongan Ayam
                    </h2>
                  </div>
                  <Badge tone="warm" size="sm">
                    {ORDERED_CHICKEN_PARTS.length} Bagian
                  </Badge>
                </div>

                {chickenMenus.length === 0 ? (
                  <EmptyState
                    title="Belum ada menu ayam potongan."
                    description="Tambahkan menu ayam atau paket di Kelola Menu untuk menyinkronkan stok."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {ORDERED_CHICKEN_PARTS.map((part) => (
                      <StockControlRow
                        key={part.value}
                        id={`stock-${part.value}`}
                        title={part.label.replace(/\b\w/g, (ch) => ch.toUpperCase())}
                        subtitle={`Dipakai di ${chickenMenus.length} menu ayam`}
                        rawValue={form[part.value] ?? '0'}
                        error={fieldErrors[part.value] || ''}
                        disabled={saving}
                        onChange={(val) => updateField(part.value, val)}
                        onStep={(delta) => stepField(part.value, delta)}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {showChicken && showFish && <hr className="border-[#E7DFD3]" />}

            {showFish && (
              <section aria-labelledby="heading-fish-stock" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Fish className="w-5 h-5 text-[#1F1915]" aria-hidden="true" />
                    <h2 id="heading-fish-stock" className="font-bold text-base text-[#1F1915]">
                      Stok Ikan
                    </h2>
                  </div>
                  <Badge tone="warm" size="sm">
                    Hanya Ikan Dori
                  </Badge>
                </div>

                {doriFishMenus.length === 0 ? (
                  <EmptyState
                    title="Belum ada menu ikan dori."
                    description="Menu ikan hanya tersedia Ikan Dori. Tambahkan Nasi Dori Katsu di Kelola Menu untuk mengatur stoknya."
                  />
                ) : (
                  <StockControlRow
                    id="stock-dori"
                    title="Ikan Dori Fillet"
                    subtitle="Menu ikan hanya tersedia Ikan Dori"
                    emptySubtitle="Stok ikan dori kosong di pembeli"
                    icon={Fish}
                    rawValue={form.dori ?? '0'}
                    error={fieldErrors.dori || ''}
                    disabled={saving}
                    onChange={(val) => updateField('dori', val)}
                    onStep={(delta) => stepField('dori', delta)}
                  />
                )}
              </section>
            )}

            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleResetDailyStock}
                disabled={saving}
              >
                Reset Stok Harian
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={saving || (chickenMenus.length === 0 && doriFishMenus.length === 0)}
              >
                {saving ? 'Menyimpan...' : 'Simpan Stok'}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
