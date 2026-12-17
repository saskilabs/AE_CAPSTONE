import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { ORDER_STATUS_FILTERS } from '../constants/domain.js';
import { menuApi, orderApi } from '../services/api.js';
import { buildCartKey, useOrderDraft } from '../hooks/useOrderDraft.js';
import { AlertBanner, Button } from '../components/atoms/index.js';
import { EmptyState, FilterPillGroup, LoadMoreFooter, PageHeader } from '../components/molecules/index.js';
import { CashierOrderModal, OrderCard } from '../components/organisms/index.js';

export const VISIBLE_ORDERS_PAGE_SIZE = 20;

export default function OrdersPage({
  initialOrders = null,
  initialMenus = null,
  initialModalOpen = false,
} = {}) {
  const initialCachedOrders = initialOrders ?? orderApi.getCachedList?.() ?? null;
  const initialCachedMenus = initialMenus ?? menuApi.getCachedList?.() ?? null;

  const [orders, setOrders] = useState(initialCachedOrders || []);
  const [menus, setMenus] = useState(() => (initialCachedMenus || []).filter((m) => m.available));
  const [loadingOrders, setLoadingOrders] = useState(initialCachedOrders === null);
  const [loadError, setLoadError] = useState('');
  const [statusError, setStatusError] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [visibleCount, setVisibleCount] = useState(VISIBLE_ORDERS_PAGE_SIZE);
  const [modalOpen, setModalOpen] = useState(initialModalOpen);
  const [aiText, setAiText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const newOrderTriggerRef = useRef(null);

  const {
    cart: draftCart,
    cartItems: draftItems,
    totalAmount,
    customerName,
    setCustomerName,
    notes,
    setNotes,
    fieldErrors,
    setFieldErrors,
    error,
    setError,
    updateQty: adjustDraftQty,
    resetDraft,
    setCart,
    validateDraft,
  } = useOrderDraft(menus);

  const closeModal = useCallback(() => setModalOpen(false), []);

  const loadOrders = useCallback(async ({ showLoading = false } = {}) => {
    if (showLoading) setLoadingOrders(true);
    setLoadError('');
    try {
      const orderList = await orderApi.list({ force: true });
      setOrders(orderList);
    } catch (err) {
      setLoadError(err.message || 'Daftar pesanan gagal dimuat.');
    } finally {
      if (showLoading) setLoadingOrders(false);
    }
  }, []);

  const ensureMenusLoaded = useCallback(async ({ force = false } = {}) => {
    try {
      const menuList = await menuApi.list({ force });
      setMenus(menuList.filter((m) => m.available));
    } catch {
      // Daftar menu akan dimuat ulang saat modal kasir dibuka.
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (initialOrders === null) {
      const hasCached = initialCachedOrders !== null;
      if (!hasCached) setLoadingOrders(true);
      orderApi
        .list({ force: true })
        .then((orderList) => {
          if (active) setOrders(orderList);
        })
        .catch((err) => {
          if (active && !hasCached) {
            setLoadError(err.message || 'Daftar pesanan gagal dimuat.');
          }
        })
        .finally(() => {
          if (active) setLoadingOrders(false);
        });
    }
    if (initialMenus === null && initialCachedMenus === null) {
      menuApi
        .list()
        .then((menuList) => {
          if (active) setMenus(menuList.filter((m) => m.available));
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [initialOrders, initialMenus]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'Semua') return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const visibleOrders = useMemo(
    () => filteredOrders.slice(0, visibleCount),
    [filteredOrders, visibleCount]
  );

  function handleSelectStatus(nextStatus) {
    setStatusFilter(nextStatus);
    setVisibleCount(VISIBLE_ORDERS_PAGE_SIZE);
  }

  const handleStatusChange = useCallback(async (orderId, nextStatus) => {
    setStatusError('');
    let previousOrders = null;
    setOrders((prev) => {
      previousOrders = prev;
      return prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o));
    });
    try {
      await orderApi.updateStatus(orderId, nextStatus);
    } catch (err) {
      if (previousOrders) setOrders(previousOrders);
      setStatusError(err.message || 'Gagal memperbarui status pesanan.');
    }
  }, []);

  async function handleAiDraft() {
    setAiLoading(true);
    setError('');
    try {
      resetDraft();
      const draft = await orderApi.aiDraft(aiText);
      setCustomerName(draft.customerName || '');
      setNotes(draft.notes || aiText);
      const nextCart = {};
      for (const item of draft.items || []) {
        const key = buildCartKey(item.menuId, item.options || null);
        nextCart[key] = Number(item.qty);
      }
      setCart(nextCart);
    } catch (err) {
      setError(err.message || 'Draft pesanan AI gagal dibuat.');
    } finally {
      setAiLoading(false);
    }
  }

  async function handleCreateOrder(e) {
    e.preventDefault();
    if (!validateDraft()) return;
    try {
      await orderApi.create({ customerName, notes, items: draftItems });
      setModalOpen(false);
      resetDraft();
      await loadOrders({ showLoading: false });
      void ensureMenusLoaded({ force: true });
    } catch (err) {
      if (err.errors) setFieldErrors(err.errors);
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pencatatan Pesanan"
        subtitle="Terima pesanan pembeli, perbarui status dapur, atau catat pesanan langsung di kasir."
        actions={
          <Button
            ref={newOrderTriggerRef}
            variant="primary"
            onClick={() => {
              setError('');
              setFieldErrors({});
              if (menus.length === 0) void ensureMenusLoaded();
              setModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Catat Pesanan Baru
          </Button>
        }
      />

      <FilterPillGroup
        options={ORDER_STATUS_FILTERS}
        activeOption={statusFilter}
        onSelect={handleSelectStatus}
      />

      {statusError && <AlertBanner message={statusError} size="sm" />}

      {loadingOrders ? (
        <p role="status" className="text-sm text-[#6B5E54] py-4">
          Memuat daftar pesanan...
        </p>
      ) : loadError && orders.length === 0 ? (
        <AlertBanner size="sm">
          <p>{loadError}</p>
          <Button
            variant="primary"
            size="sm"
            className="mt-3"
            onClick={() => loadOrders({ showLoading: true })}
          >
            Coba Lagi
          </Button>
        </AlertBanner>
      ) : (
        <div className="space-y-3">
          {filteredOrders.length === 0 ? (
            <EmptyState title="Belum ada pesanan dengan status ini." padding="lg" className="p-8" />
          ) : (
            <>
              {visibleOrders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  onStatusChange={handleStatusChange}
                />
              ))}
              <LoadMoreFooter
                shownCount={visibleOrders.length}
                totalCount={filteredOrders.length}
                itemLabel="pesanan"
                onLoadMore={() => setVisibleCount((c) => c + VISIBLE_ORDERS_PAGE_SIZE)}
                className="pt-2"
              />
            </>
          )}
        </div>
      )}

      <CashierOrderModal
        open={modalOpen}
        menus={menus}
        draftCart={draftCart}
        customerName={customerName}
        notes={notes}
        fieldErrors={fieldErrors}
        error={error}
        totalAmount={totalAmount}
        triggerRef={newOrderTriggerRef}
        onCustomerNameChange={setCustomerName}
        onNotesChange={setNotes}
        aiText={aiText}
        aiLoading={aiLoading}
        onAiTextChange={setAiText}
        onAiDraft={handleAiDraft}
        onAdjustQty={adjustDraftQty}
        onSubmit={handleCreateOrder}
        onClose={closeModal}
      />
    </div>
  );
}
