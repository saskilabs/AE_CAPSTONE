import { useState } from 'react';
import { CHICKEN_PARTS } from '../../constants/domain.js';
import { buildCartKey, sumCartQtyForPart } from '../../hooks/useOrderDraft.js';
import { getPartStock, isChickenMenu, isGeneralStockMenu } from '../../utils/chicken.js';
import { formatRupiah } from '../../utils/format.js';
import AlertBanner from '../atoms/AlertBanner.jsx';
import Button from '../atoms/Button.jsx';
import Input from '../atoms/Input.jsx';
import Select from '../atoms/Select.jsx';
import Textarea from '../atoms/Textarea.jsx';
import FormField from '../molecules/FormField.jsx';
import ModalDialog from '../molecules/ModalDialog.jsx';
import QuantityStepper from '../molecules/QuantityStepper.jsx';

export default function CashierOrderModal({
  open,
  menus = [],
  draftCart = {},
  customerName = '',
  notes = '',
  fieldErrors = {},
  error = '',
  totalAmount = 0,
  triggerRef,
  onCustomerNameChange,
  onNotesChange,
  aiText = '',
  aiLoading = false,
  onAiTextChange,
  onAiDraft,
  onAdjustQty,
  onSubmit,
  onClose,
}) {
  // Menu ayam di kasir dipesan per bagian ayam; bagian terpilih disimpan per menu.
  const [partByMenu, setPartByMenu] = useState({});

  return (
    <ModalDialog
      open={open}
      titleId="order-modal-title"
      title="Catat Pesanan Baru (Kasir)"
      triggerRef={triggerRef}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      headerBorder={true}
    >
      <form onSubmit={onSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto" noValidate>
        <fieldset className="rounded-xl border border-[#E7DFD3] bg-[#FAF7F2] p-3.5">
          <legend className="px-1 text-xs font-bold text-[#1F1915]">Buat draft dari teks pesanan</legend>
          <p className="mb-2 text-xs leading-relaxed text-[#6B5E54]">
            Periksa kembali menu dan jumlah sebelum menyimpan transaksi.
          </p>
          <Textarea
            id="order-ai-text"
            rows={2}
            value={aiText}
            onChange={(event) => onAiTextChange?.(event.target.value)}
            placeholder="Contoh: Pesan 2 Nasi Ayam Goreng Kremes dada dan 1 Es Teh Manis"
          />
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="mt-2"
            disabled={aiLoading || !String(aiText).trim()}
            onClick={() => onAiDraft?.()}
          >
            {aiLoading ? 'Menyusun draft...' : 'Susun Draft Pesanan'}
          </Button>
        </fieldset>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField id="order-customer-name" label="Nama Pelanggan *" error={fieldErrors.customerName}>
            <Input
              id="order-customer-name"
              type="text"
              value={customerName}
              error={fieldErrors.customerName}
              onChange={(e) => onCustomerNameChange?.(e.target.value)}
              placeholder="Contoh: Pembeli Meja 2"
            />
          </FormField>

          <FormField id="order-notes" label="Catatan" error={fieldErrors.notes}>
            <Input
              id="order-notes"
              type="text"
              value={notes}
              error={fieldErrors.notes}
              onChange={(e) => onNotesChange?.(e.target.value)}
              placeholder="Opsional..."
            />
          </FormField>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#1F1915] mb-2">Pilih Menu *</p>
          <div className="divide-y divide-[#F1EAE0] border border-[#E7DFD3] rounded-xl max-h-72 overflow-y-auto bg-white">
            {menus.length === 0 ? (
              <p className="px-4 py-5 text-xs text-[#6B5E54] text-center">
                Belum ada menu tersedia saat ini.
              </p>
            ) : (
              menus.map((menu) => {
                const chicken = isChickenMenu(menu);
                const generalStock = isGeneralStockMenu(menu);
                const selectedPart = partByMenu[menu.id] || CHICKEN_PARTS[0].value;
                const lineKey = chicken
                  ? buildCartKey(menu.id, { chickenPart: selectedPart })
                  : menu.id;
                const qty = draftCart[lineKey] || 0;
                const remaining = chicken
                  ? Math.max(
                      0,
                      getPartStock(menu, selectedPart) - sumCartQtyForPart(draftCart, menu.id, selectedPart)
                    )
                  : null;
                const generalRemaining = generalStock ? Math.max(0, Number(menu.stokUmum) - qty) : null;
                return (
                  <div
                    key={menu.id}
                    className="px-3.5 py-3 grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_12.5rem_auto] items-center gap-x-3 gap-y-2"
                  >
                    <div className={`min-w-0 ${chicken ? 'col-span-2 sm:col-span-1' : ''}`}>
                      <p className="text-sm font-semibold text-[#1F1915] break-words leading-snug">
                        {menu.name}
                      </p>
                      <p className="text-xs text-[#6B5E54] tabular-nums mt-0.5">
                        {formatRupiah(menu.price)}
                        {generalStock && ` • Sisa ${generalRemaining}`}
                      </p>
                    </div>
                    {chicken ? (
                      <div className="min-w-0 w-full sm:w-[12.5rem]">
                        <Select
                          aria-label={`Bagian ayam untuk ${menu.name}`}
                          value={selectedPart}
                          onChange={(e) =>
                            setPartByMenu((prev) => ({ ...prev, [menu.id]: e.target.value }))
                          }
                          className="text-xs"
                        >
                          {CHICKEN_PARTS.map((part) => (
                            <option key={part.value} value={part.value}>
                              {part.label} (sisa{' '}
                              {Math.max(
                                0,
                                getPartStock(menu, part.value) -
                                  sumCartQtyForPart(draftCart, menu.id, part.value)
                              )}
                              )
                            </option>
                          ))}
                        </Select>
                      </div>
                    ) : (
                      <div className="hidden sm:block" aria-hidden="true" />
                    )}
                    <div className="shrink-0 justify-self-end">
                      <QuantityStepper
                        itemName={menu.name}
                        qty={qty}
                        variant="plain"
                        disableIncrement={
                          (chicken && remaining <= 0) || (generalStock && generalRemaining <= 0)
                        }
                        onDecrement={() => onAdjustQty?.(lineKey, -1)}
                        onIncrement={() => onAdjustQty?.(lineKey, 1)}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
          {fieldErrors.items && (
            <p className="text-xs text-rose-700 mt-1">{fieldErrors.items}</p>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#E7DFD3]">
          <span className="text-sm font-semibold text-[#6B5E54]">Total Otomatis</span>
          <span className="text-lg font-extrabold tabular-nums text-[#C84B24]">
            {formatRupiah(totalAmount)}
          </span>
        </div>

        {error && <AlertBanner message={error} />}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} className="py-2">
            Batal
          </Button>
          <Button type="submit" variant="primary" className="py-2">
            Simpan Pesanan
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
