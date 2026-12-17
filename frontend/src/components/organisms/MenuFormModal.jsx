import { CHICKEN_PARTS } from '../../constants/domain.js';
import { isChickenMenu, isDoriFishMenu, isGeneralStockMenu } from '../../utils/chicken.js';
import AlertBanner from '../atoms/AlertBanner.jsx';
import Button from '../atoms/Button.jsx';
import Checkbox from '../atoms/Checkbox.jsx';
import Input from '../atoms/Input.jsx';
import Select from '../atoms/Select.jsx';
import Textarea from '../atoms/Textarea.jsx';
import FormField from '../molecules/FormField.jsx';
import ModalDialog from '../molecules/ModalDialog.jsx';

export default function MenuFormModal({
  open,
  editingId,
  form,
  fieldErrors = {},
  error = '',
  saving = false,
  categories = [],
  triggerRef,
  onChangeForm,
  onSave,
  onClose,
}) {
  return (
    <ModalDialog
      open={open}
      titleId="menu-modal-title"
      title={editingId ? 'Ubah Menu' : 'Tambah Menu Baru'}
      triggerRef={triggerRef}
      onClose={onClose}
      maxWidthClass="max-w-md"
      headerBorder={false}
    >
      <form onSubmit={onSave} className="space-y-4" noValidate>
        <FormField id="menu-name" label="Nama Menu *" error={fieldErrors.name}>
          <Input
            id="menu-name"
            type="text"
            value={form.name}
            error={fieldErrors.name}
            onChange={(e) => onChangeForm({ ...form, name: e.target.value }, 'name')}
            placeholder="Contoh: Ayam Geprek Sambal Ijo"
          />
          <p className="mt-1 text-xs text-[#6B5E54]">
            Menu ikan hanya mendukung ikan dori (contoh: Nasi Dori Katsu).
          </p>
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField id="menu-category" label="Kategori" error={fieldErrors.category}>
            <Select
              id="menu-category"
              value={form.category}
              error={fieldErrors.category}
              onChange={(e) => onChangeForm({ ...form, category: e.target.value }, 'category')}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField id="menu-price" label="Harga (Rp) *" error={fieldErrors.price}>
            <Input
              id="menu-price"
              type="number"
              min="500"
              step="500"
              value={form.price}
              error={fieldErrors.price}
              onChange={(e) => onChangeForm({ ...form, price: e.target.value }, 'price')}
              placeholder="15000"
              className="tabular-nums"
            />
          </FormField>
        </div>

        <FormField id="menu-description" label="Deskripsi singkat" error={fieldErrors.description}>
          <Textarea
            id="menu-description"
            rows={2}
            value={form.description}
            error={fieldErrors.description}
            onChange={(e) => onChangeForm({ ...form, description: e.target.value }, 'description')}
            placeholder="Keterangan porsi, sambal, atau lauk pendamping..."
          />
        </FormField>

        {isChickenMenu(form) && (
          <fieldset className="border border-[#E7DFD3] bg-[#FAF7F2] rounded-xl p-4">
            <legend className="px-1 text-sm font-bold text-[#1F1915]">Pengaturan Stok Ayam</legend>
            <p className="text-xs text-[#6B5E54] mb-3">
              Masukkan jumlah stok setiap bagian ayam dalam satuan potong.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CHICKEN_PARTS.map((part) => {
                const fieldId = `menu-${part.stockField}`;
                return (
                  <FormField
                    key={part.stockField}
                    id={fieldId}
                    label={`Stok Ayam ${part.label}`}
                    error={fieldErrors[part.stockField]}
                  >
                    <Input
                      id={fieldId}
                      type="number"
                      min="0"
                      step="1"
                      value={form[part.stockField] ?? 0}
                      error={fieldErrors[part.stockField]}
                      onChange={(e) =>
                        onChangeForm({ ...form, [part.stockField]: e.target.value }, part.stockField)
                      }
                      className="tabular-nums"
                    />
                  </FormField>
                );
              })}
            </div>
          </fieldset>
        )}

        {isGeneralStockMenu(form) && (
          <fieldset className="rounded-xl border border-[#E7DFD3] bg-[#FAF7F2] p-4">
            <legend className="px-1 text-sm font-bold text-[#1F1915]">Pengaturan Stok Menu</legend>
            <p className="mb-3 text-xs text-[#6B5E54]">
              {isDoriFishMenu(form)
                ? 'Untuk ikan, hanya tersedia ikan dori. Masukkan jumlah porsi ikan dori yang tersedia.'
                : 'Masukkan jumlah porsi atau unit yang tersedia.'}
            </p>
            <FormField id="menu-stokUmum" label="Stok tersedia" error={fieldErrors.stokUmum}>
              <Input
                id="menu-stokUmum"
                type="number"
                min="0"
                step="1"
                value={form.stokUmum ?? 0}
                error={fieldErrors.stokUmum}
                onChange={(e) => onChangeForm({ ...form, stokUmum: e.target.value }, 'stokUmum')}
                className="tabular-nums"
              />
            </FormField>
          </fieldset>
        )}

        <Checkbox
          id="menu-available"
          label="Menu tersedia hari ini"
          checked={form.available}
          onChange={(e) => onChangeForm({ ...form, available: e.target.checked }, 'available')}
        />

        {error && <AlertBanner message={error} />}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan Menu'}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
