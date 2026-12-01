import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Apple,
  Barcode,
  Banknote,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Cookie,
  Croissant,
  Hash,
  LayoutGrid,
  List,
  Lock,
  Milk,
  Minus,
  Package,
  Plus,
  Printer,
  Receipt,
  Search,
  ShoppingCart,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { NavPage } from '../components/Layout';
import { NumericKeypadPad } from '../components/NumericKeypad';
import { ThermalReceiptModal } from '../components/ThermalReceiptModal';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Product, SaleInvoice } from '../types/omnipos';
import {
  blockDecimalKeyDown,
  centsToInput,
  formatDZD,
  formatQty,
  inputToCents,
  sanitizeIntegerInput,
} from '../utils/format';
import {
  applyBarcodeKeypadKey,
  applyKeypadKey,
  sanitizeTypedNumericValue,
} from '../utils/keypad';
import {
  calculateTieredLinePricing,
  groupNoBarcodeProductsByCategory,
  type PosCartLine,
} from '../utils/posCart';

type CartLine = PosCartLine;
type PosKeypadTarget = { type: 'barcode' } | { type: 'qty'; key: string };
type SortMode = 'alpha' | 'price_asc' | 'price_desc' | 'stock_desc';

function getCategoryIcon(name: string): React.ComponentType<{ className?: string }> {
  const n = name.toLowerCase();
  if (n.includes('مشروب') || n.includes('boisson') || n.includes('café') || n.includes('thé')) {
    return Coffee;
  }
  if (n.includes('ألبان') || n.includes('حليب') || n.includes('lait')) {
    return Milk;
  }
  if (n.includes('فواكه') || n.includes('خضر') || n.includes('fruit') || n.includes('légume')) {
    return Apple;
  }
  if (n.includes('مخبوز') || n.includes('خبز') || n.includes('pain') || n.includes('boulanger')) {
    return Croissant;
  }
  if (n.includes('وجبات') || n.includes('بسكويت') || n.includes('حلا') || n.includes('snack') || n.includes('biscuit')) {
    return Cookie;
  }
  if (n.includes('بدون') || n.includes('sans') || n.includes('autre') || n.includes('أخرى')) {
    return Package;
  }
  return Tag;
}

const CartQtyField: React.FC<{
  value: string;
  allowDecimal: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onChangeDraft: (next: string) => void;
  onCommitDraft: () => void;
}> = ({ value, allowDecimal, isSelected, onSelect, onChangeDraft, onCommitDraft }) => {
  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      value={value}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onFocus={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          onCommitDraft();
          return;
        }
        if (!allowDecimal && (e.key === '.' || e.key === ',')) {
          e.preventDefault();
          return;
        }
        if (e.key === 'e' || e.key === 'E' || e.key === '+') {
          e.preventDefault();
        }
      }}
      onChange={(e) => {
        onChangeDraft(sanitizeTypedNumericValue(e.target.value, { allowDecimal, allowNegative: false }));
      }}
      onBlur={onCommitDraft}
      className={`w-12 rounded-md border py-0.5 text-center font-mono text-xs font-semibold tabular-nums focus:outline-none transition-colors ${
        isSelected
          ? 'border-emerald-600 bg-white ring-1 ring-emerald-500/40'
          : 'border-slate-200 bg-white'
      }`}
    />
  );
};

export const PosPage: React.FC<{ onNavigate: (page: NavPage) => void }> = ({ onNavigate }) => {
  const { lang, t, settings, activeCashSession, refreshActiveSession, notify } = useApp();
  const currency = settings?.currency || 'DZD';
  const allowNegative = settings?.allow_negative_stock === 'true';

  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [amountReceivedInput, setAmountReceivedInput] = useState('');
  const [submittingSale, setSubmittingSale] = useState(false);
  const [completedSale, setCompletedSale] = useState<SaleInvoice | null>(null);
  const [autoPrintReceipt, setAutoPrintReceipt] = useState(false);
  const [hideReceiptChangeDetails, setHideReceiptChangeDetails] = useState(false);
  const [pendingPrintMode, setPendingPrintMode] = useState<boolean>(true);

  const [selectedNoBarcodeCat, setSelectedNoBarcodeCat] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('alpha');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [catalogPage, setCatalogPage] = useState(1);

  const [keypadTarget, setKeypadTarget] = useState<PosKeypadTarget>({ type: 'barcode' });
  const [qtyDraft, setQtyDraft] = useState<{ key: string; value: string } | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const scanBufferRef = useRef<{ text: string; lastTs: number }>({ text: '', lastTs: 0 });

  const loadProducts = useCallback(async () => {
    try {
      const list = await apiRequest<Product[]>('/products?active=true');
      setProducts(list);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load products');
    }
  }, [notify]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const noBarcodeGroups = useMemo(
    () => groupNoBarcodeProductsByCategory(products, lang, t.pos.uncategorized),
    [lang, products, t.pos.uncategorized]
  );

  const displayedCategoryProducts = useMemo(() => {
    const baseList =
      selectedNoBarcodeCat === 'all'
        ? noBarcodeGroups.flatMap((g) => g.products)
        : noBarcodeGroups.find((g) => g.categoryKey === selectedNoBarcodeCat)?.products ||
          noBarcodeGroups.flatMap((g) => g.products);

    const q = searchQuery.trim().toLowerCase();
    const isNumericOnly = /^\d+$/.test(q);
    const filtered =
      q && !isNumericOnly
        ? baseList.filter(
            (p) =>
              p.name_fr.toLowerCase().includes(q) ||
              p.name_ar.toLowerCase().includes(q) ||
              (p.description && p.description.toLowerCase().includes(q))
          )
        : baseList;

    const locale = lang === 'ar' ? 'ar' : 'fr';
    return [...filtered].sort((a, b) => {
      if (sortMode === 'price_asc') {
        return a.unit_selling_price_cents - b.unit_selling_price_cents;
      }
      if (sortMode === 'price_desc') {
        return b.unit_selling_price_cents - a.unit_selling_price_cents;
      }
      if (sortMode === 'stock_desc') {
        return b.stock_qty - a.stock_qty;
      }
      const nameA = lang === 'ar' ? a.name_ar || a.name_fr : a.name_fr || a.name_ar;
      const nameB = lang === 'ar' ? b.name_ar || b.name_fr : b.name_fr || b.name_ar;
      return nameA.localeCompare(nameB, locale);
    });
  }, [lang, noBarcodeGroups, searchQuery, selectedNoBarcodeCat, sortMode]);

  useEffect(() => {
    setCatalogPage(1);
  }, [selectedNoBarcodeCat, sortMode, viewMode, searchQuery]);

  const pageSize = viewMode === 'grid' ? 12 : 8;
  const totalCatalogPages = Math.max(1, Math.ceil(displayedCategoryProducts.length / pageSize));
  const safeCatalogPage = Math.min(catalogPage, totalCatalogPages);
  const pagedCategoryProducts = useMemo(() => {
    const start = (safeCatalogPage - 1) * pageSize;
    return displayedCategoryProducts.slice(start, start + pageSize);
  }, [displayedCategoryProducts, pageSize, safeCatalogPage]);

  const getCartBaseUnitsForProduct = useCallback(
    (productId: number, currentCart: CartLine[]) => {
      return currentCart
        .filter((l) => l.product.id === productId)
        .reduce((acc, l) => acc + l.qty, 0);
    },
    []
  );

  const addToCart = useCallback(
    (product: Product, isPackScan: boolean, barcodeScanned: string | null = null) => {
      const unitsToAdd = isPackScan && product.has_pack ? Math.max(1, product.units_per_pack) : 1;

      setCart((prev) => {
        const usedBase = getCartBaseUnitsForProduct(product.id, prev);
        if (!allowNegative && usedBase + unitsToAdd > product.stock_qty) {
          notify('error', `${t.pos.stockAvail}: ${formatQty(product.stock_qty)}`);
          return prev;
        }
        const key = String(product.id);
        const existingIdx = prev.findIndex((l) => l.key === key);
        if (existingIdx >= 0) {
          const next = [...prev];
          next[existingIdx] = {
            ...next[existingIdx],
            qty: Math.round((next[existingIdx].qty + unitsToAdd) * 1000) / 1000,
          };
          return next;
        }
        return [
          ...prev,
          {
            key,
            product,
            isPack: false,
            qty: unitsToAdd,
            unitPriceCents: product.unit_selling_price_cents,
            barcodeScanned,
          },
        ];
      });
    },
    [allowNegative, getCartBaseUnitsForProduct, notify, t.pos.stockAvail]
  );

  const handleBarcodeLookup = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;
      const localUnit = products.find((p) => p.unit_barcode === code);
      if (localUnit) {
        addToCart(localUnit, false, code);
        setSearchQuery('');
        return;
      }
      const localPack = products.find((p) => p.has_pack && p.pack_barcode === code);
      if (localPack) {
        addToCart(localPack, true, code);
        setSearchQuery('');
        return;
      }

      try {
        const match = await apiRequest<{ product: Product; matchedAs: 'unit' | 'pack' }>(
          `/products/barcode/${encodeURIComponent(code)}`
        );
        addToCart(match.product, match.matchedAs === 'pack', code);
        setSearchQuery('');
      } catch {
        notify('error', `${t.pos.barcodeNotFound} (${code})`);
      }
    },
    [addToCart, notify, products, t.pos.barcodeNotFound]
  );

  const selectedCartLine = useMemo(() => {
    if (keypadTarget.type !== 'qty') return null;
    return cart.find((l) => l.key === keypadTarget.key) || null;
  }, [cart, keypadTarget]);

  const effectiveKeypadTarget: PosKeypadTarget =
    keypadTarget.type === 'qty' && selectedCartLine ? keypadTarget : { type: 'barcode' };

  const updateLineQty = (key: string, nextQtyRaw: number): boolean => {
    if (Number.isNaN(nextQtyRaw) || nextQtyRaw <= 0) {
      setCart((prev) => prev.filter((l) => l.key !== key));
      setQtyDraft((prev) => (prev?.key === key ? null : prev));
      return true;
    }
    const line = cart.find((l) => l.key === key);
    if (!line) return false;

    const cleanQty = line.product.allow_decimal
      ? Math.round(nextQtyRaw * 1000) / 1000
      : Math.floor(nextQtyRaw);
    if (cleanQty <= 0) {
      setCart((prev) => prev.filter((l) => l.key !== key));
      setQtyDraft((prev) => (prev?.key === key ? null : prev));
      return true;
    }

    const otherBase = cart
      .filter((l) => l.product.id === line.product.id && l.key !== key)
      .reduce((acc, l) => acc + l.qty, 0);
    const needed = otherBase + cleanQty;

    if (!allowNegative && needed > line.product.stock_qty) {
      notify('error', `${t.pos.stockAvail}: ${formatQty(line.product.stock_qty)}`);
      return false;
    }

    setCart((prev) => prev.map((l) => (l.key === key ? { ...l, qty: cleanQty } : l)));
    return true;
  };

  const handlePosKeypadPress = (key: string) => {
    if (effectiveKeypadTarget.type === 'barcode') {
      setSearchQuery((prev) => applyBarcodeKeypadKey(prev, key));
      return;
    }

    if (!selectedCartLine) return;
    const currentStr =
      qtyDraft && qtyDraft.key === selectedCartLine.key
        ? qtyDraft.value
        : String(selectedCartLine.qty);
    const nextStr = applyKeypadKey(currentStr, key, {
      allowDecimal: Boolean(selectedCartLine.product.allow_decimal),
      allowNegative: false,
    });

    if (nextStr === '' || nextStr.endsWith('.')) {
      setQtyDraft({ key: selectedCartLine.key, value: nextStr });
      return;
    }

    const parsed = Number.parseFloat(nextStr);
    if (!Number.isNaN(parsed) && parsed > 0) {
      const ok = updateLineQty(selectedCartLine.key, parsed);
      setQtyDraft(ok ? { key: selectedCartLine.key, value: nextStr } : null);
    } else {
      setQtyDraft({ key: selectedCartLine.key, value: nextStr });
    }
  };

  const handlePosStepQty = (deltaSign: 1 | -1) => {
    if (effectiveKeypadTarget.type !== 'qty' || !selectedCartLine) return;
    setQtyDraft(null);
    const step = selectedCartLine.product.allow_decimal ? 0.5 : 1;
    updateLineQty(selectedCartLine.key, selectedCartLine.qty + deltaSign * step);
  };

  const commitSelectedQtyDraft = () => {
    if (!selectedCartLine) {
      setQtyDraft(null);
      return;
    }
    if (qtyDraft && qtyDraft.key === selectedCartLine.key) {
      const parsed = Number.parseFloat(qtyDraft.value);
      if (!Number.isNaN(parsed) && parsed > 0) {
        updateLineQty(selectedCartLine.key, parsed);
      }
      setQtyDraft(null);
    }
  };

  const handlePosKeypadDone = () => {
    if (effectiveKeypadTarget.type === 'barcode') {
      if (searchQuery.trim()) {
        handleBarcodeLookup(searchQuery);
      }
      return;
    }
    commitSelectedQtyDraft();
  };

  const cartTotalCents = useMemo(
    () =>
      cart.reduce(
        (sum, l) => sum + calculateTieredLinePricing(l.product, l.qty).lineTotalCents,
        0
      ),
    [cart]
  );

  const receivedCents = inputToCents(amountReceivedInput);
  const changeCents = receivedCents - cartTotalCents;

  const executeSale = useCallback(
    async (withPrint: boolean, customReceivedCents?: number, hideChangeDetails = false) => {
      if (cart.length === 0 || submittingSale) return;
      if (!activeCashSession) {
        notify('error', t.pos.openSessionWarning);
        return;
      }
      const effectiveReceived = customReceivedCents ?? receivedCents;
      if (effectiveReceived < cartTotalCents) {
        notify('error', 'Amount received is less than total');
        return;
      }

      setSubmittingSale(true);
      try {
        const sale = await apiRequest<SaleInvoice>('/sales', {
          method: 'POST',
          body: JSON.stringify({
            items: cart.map((l) => ({
              product_id: l.product.id,
              qty: l.qty,
              is_pack: l.isPack,
              barcode_scanned: l.barcodeScanned,
            })),
            amount_received_cents: effectiveReceived,
          }),
        });
        setCart([]);
        setQtyDraft(null);
        setKeypadTarget({ type: 'barcode' });
        setShowCheckoutModal(false);
        setAutoPrintReceipt(withPrint);
        setHideReceiptChangeDetails(hideChangeDetails);
        setCompletedSale(sale);
        notify(
          'success',
          !hideChangeDetails && sale.change_cents > 0
            ? `${t.pos.saleSuccess} (${t.pos.changeDue}: ${formatDZD(sale.change_cents, lang, currency)})`
            : t.pos.saleSuccess
        );
        await Promise.all([loadProducts(), refreshActiveSession()]);
        searchInputRef.current?.focus();
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Sale failed');
      } finally {
        setSubmittingSale(false);
      }
    },
    [
      activeCashSession,
      cart,
      cartTotalCents,
      currency,
      lang,
      loadProducts,
      notify,
      receivedCents,
      refreshActiveSession,
      submittingSale,
      t.pos.changeDue,
      t.pos.openSessionWarning,
      t.pos.saleSuccess,
    ]
  );

  const openCheckoutWithMode = useCallback(
    (withPrint: boolean) => {
      if (cart.length === 0) return;
      if (!activeCashSession) {
        notify('error', t.pos.openSessionWarning);
        return;
      }
      setPendingPrintMode(withPrint);
      setAmountReceivedInput(String(Math.ceil(cartTotalCents / 100)));
      setShowCheckoutModal(true);
    },
    [activeCashSession, cart.length, cartTotalCents, notify, t.pos.openSessionWarning]
  );

  const handleClearCart = useCallback(() => {
    setCart([]);
    setQtyDraft(null);
    setKeypadTarget({ type: 'barcode' });
    setShowCheckoutModal(false);
    searchInputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (e.key === 'F4') {
        e.preventDefault();
        if (cart.length > 0 && !submittingSale) {
          handleClearCart();
        }
        return;
      }
      if (e.key === 'F8') {
        e.preventDefault();
        if (completedSale) {
          if (!autoPrintReceipt) {
            setCompletedSale(null);
            setAutoPrintReceipt(false);
            setHideReceiptChangeDetails(false);
            searchInputRef.current?.focus();
          }
          return;
        }
        if (showCheckoutModal) {
          if (cart.length > 0 && activeCashSession && !submittingSale) {
            executeSale(false);
          }
        } else {
          executeSale(false, cartTotalCents, true);
        }
        return;
      }
      if (e.key === 'F9') {
        e.preventDefault();
        if (completedSale) return;
        if (showCheckoutModal) {
          if (cart.length > 0 && activeCashSession && !submittingSale) {
            executeSale(true);
          }
        } else {
          openCheckoutWithMode(true);
        }
        return;
      }
      if (e.key === 'Escape') {
        setShowCheckoutModal(false);
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const now = Date.now();
      if (e.key === 'Enter' && scanBufferRef.current.text.length >= 4) {
        const scanned = scanBufferRef.current.text;
        scanBufferRef.current = { text: '', lastTs: 0 };
        handleBarcodeLookup(scanned);
        return;
      }
      if (e.key.length === 1) {
        if (now - scanBufferRef.current.lastTs > 120) {
          scanBufferRef.current = { text: e.key, lastTs: now };
        } else {
          scanBufferRef.current = { text: scanBufferRef.current.text + e.key, lastTs: now };
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeCashSession,
    autoPrintReceipt,
    cart.length,
    cartTotalCents,
    completedSale,
    executeSale,
    handleBarcodeLookup,
    handleClearCart,
    openCheckoutWithMode,
    showCheckoutModal,
    submittingSale,
  ]);

  const submitSale = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeSale(pendingPrintMode);
  };

  return (
    <div className="h-full flex flex-col gap-3 overflow-hidden">
      {!activeCashSession && (
        <div className="shrink-0 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm font-medium text-amber-900">
            {t.pos.openSessionWarning}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('cashRegister')}
            className="rounded-lg bg-amber-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
          >
            {t.pos.goToCashRegister}
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-hidden">
        {/* Start Column: Search/Barcode + Categories Strip + Category Products Grid (No Quick Search Panel) */}
        <div className="lg:col-span-7 flex flex-col gap-3 min-h-0 h-full overflow-hidden">
          {/* Row 1: "All" Button + Search/Barcode Bar */}
          <div className="shrink-0 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSelectedNoBarcodeCat('all')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold border transition-colors whitespace-nowrap ${
                selectedNoBarcodeCat === 'all'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="h-4 w-4 shrink-0" />
              <span>{t.all}</span>
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchQuery.trim()) handleBarcodeLookup(searchQuery);
              }}
              className="flex-1 flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onFocus={() => {
                    setKeypadTarget({ type: 'barcode' });
                    setQtyDraft(null);
                  }}
                  onClick={() => {
                    setKeypadTarget({ type: 'barcode' });
                    setQtyDraft(null);
                  }}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.pos.scanOrSearch}
                  className={`w-full rounded-xl border bg-white ps-9 pe-8 py-2.5 text-sm focus:border-emerald-600 focus:outline-none transition-colors ${
                    effectiveKeypadTarget.type === 'barcode'
                      ? 'border-emerald-500 ring-1 ring-emerald-500/25'
                      : 'border-slate-200'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
              >
                <Barcode className="h-4 w-4" />
                <span>Scan</span>
              </button>
            </form>
          </div>

          {/* Row 2: Horizontal Category Icon Cards */}
          {noBarcodeGroups.length > 0 && (
            <div className="shrink-0 flex flex-wrap items-stretch gap-2">
              {noBarcodeGroups.map((group) => {
                const CatIcon = getCategoryIcon(group.categoryName);
                const isActive = selectedNoBarcodeCat === group.categoryKey;
                return (
                  <button
                    key={group.categoryKey}
                    type="button"
                    onClick={() => setSelectedNoBarcodeCat(group.categoryKey)}
                    className={`min-w-[92px] flex flex-col items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-500 hover:bg-slate-50'
                    }`}
                  >
                    <CatIcon
                      className={`h-4 w-4 ${isActive ? 'text-emerald-400' : 'text-emerald-600'}`}
                    />
                    <span className="truncate max-w-[110px]">{group.categoryName}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        isActive ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {group.products.length}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Row 3: Category Products Grid Card (Fixed Height, Paginated, No Scroll) */}
          <div className="flex-1 min-h-0 rounded-xl border border-slate-200 bg-white flex flex-col overflow-hidden">
            <div className="shrink-0 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500">{t.pos.sortLabel}:</span>
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:outline-none"
                >
                  <option value="alpha">{t.pos.sortAlpha}</option>
                  <option value="price_asc">{t.pos.sortPriceAsc}</option>
                  <option value="price_desc">{t.pos.sortPriceDesc}</option>
                  <option value="stock_desc">{t.pos.sortStockDesc}</option>
                </select>
                <span className="hidden sm:inline text-[11px] text-slate-400 tabular-nums">
                  · {displayedCategoryProducts.length} {t.prod.totalItems}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {totalCatalogPages > 1 && (
                  <div className="flex items-center gap-1 text-xs">
                    <button
                      type="button"
                      disabled={safeCatalogPage <= 1}
                      onClick={() => setCatalogPage((p) => Math.max(1, p - 1))}
                      className="h-7 w-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />
                    </button>
                    <span className="px-1.5 font-mono text-[11px] text-slate-600 tabular-nums">
                      {safeCatalogPage}/{totalCatalogPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeCatalogPage >= totalCatalogPages}
                      onClick={() => setCatalogPage((p) => Math.min(totalCatalogPages, p + 1))}
                      className="h-7 w-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
                    </button>
                  </div>
                )}

                <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`rounded-md p-1.5 transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`rounded-md p-1.5 transition-colors ${
                      viewMode === 'list'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 p-3 flex flex-col overflow-hidden">
              {pagedCategoryProducts.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-xs text-slate-400 gap-1">
                  <span>{t.noData}</span>
                  <span className="text-[11px] text-slate-400">{t.pos.barcodeHint}</span>
                </div>
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 auto-rows-fr flex-1 min-h-0">
                  {pagedCategoryProducts.map((p) => {
                    const catLabel =
                      lang === 'ar'
                        ? p.category_name_ar || p.category_name_fr || t.pos.uncategorized
                        : p.category_name_fr || p.category_name_ar || t.pos.uncategorized;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={!allowNegative && p.stock_qty <= 0}
                        onClick={() => addToCart(p, false)}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col justify-between text-start hover:border-emerald-500 hover:bg-emerald-50/30 disabled:opacity-45 transition-colors"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="text-[10px] font-medium text-slate-400 truncate">
                            {catLabel}
                          </div>
                          <div className="text-xs sm:text-sm font-semibold text-slate-900 line-clamp-2 leading-snug">
                            {lang === 'ar' ? p.name_ar : p.name_fr}
                          </div>
                        </div>

                        <div className="mt-2 pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2">
                          <div>
                            <div className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                              {formatDZD(p.unit_selling_price_cents, lang, currency)}
                            </div>
                            <div className="text-[10px] text-slate-500 tabular-nums">
                              {t.pos.stockAvail}: {formatQty(p.stock_qty)}
                            </div>
                          </div>
                          <span className="h-7 w-7 rounded-full border border-slate-200 bg-white flex items-center justify-center text-slate-700 shrink-0">
                            <Plus className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 auto-rows-min flex-1 min-h-0">
                  {pagedCategoryProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={!allowNegative && p.stock_qty <= 0}
                      onClick={() => addToCart(p, false)}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 flex items-center justify-between gap-3 text-start hover:border-emerald-500 hover:bg-emerald-50/30 disabled:opacity-45 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                          {lang === 'ar' ? p.name_ar : p.name_fr}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {t.pos.stockAvail}: {formatQty(p.stock_qty)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs sm:text-sm font-bold text-emerald-700 tabular-nums">
                          {formatDZD(p.unit_selling_price_cents, lang, currency)}
                        </span>
                        <span className="h-7 w-7 rounded-full border border-slate-200 bg-white flex items-center justify-center text-slate-700">
                          <Plus className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* End Column: Sales Invoice (Cart) + Docked 4-Col Numeric Keypad */}
        <div className="lg:col-span-5 flex flex-col gap-3 min-h-0 h-full overflow-hidden">
          {/* Sales Invoice / Cart Card */}
          <div className="flex-1 min-h-0 rounded-xl border border-slate-200 bg-white flex flex-col overflow-hidden">
            <div className="shrink-0 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Receipt className="h-4 w-4 text-slate-700" />
                <span>{t.pos.salesInvoice}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <Lock className="h-3 w-3" />
                <span>{t.pos.cashierPriceLocked}</span>
              </div>
            </div>

            {/* Table Column Headers */}
            <div className="shrink-0 bg-slate-50 border-b border-slate-200 px-3 py-1.5 grid grid-cols-12 gap-1.5 text-[11px] font-semibold text-slate-600">
              <span className="col-span-1 text-center">#</span>
              <span className="col-span-4">{t.pos.productCol}</span>
              <span className="col-span-3 text-center">{t.qty}</span>
              <span className="col-span-2 text-end">{t.pos.unitPriceShort}</span>
              <span className="col-span-2 text-end">{t.pos.lineTotalShort}</span>
            </div>

            {/* Cart Lines Body */}
            <div className="flex-1 min-h-0 overflow-y-auto px-2 py-1 divide-y divide-slate-100">
              {cart.length === 0 ? (
                <div className="h-full min-h-[120px] flex flex-col items-center justify-center text-center text-xs text-slate-400 px-6 gap-2">
                  <ShoppingCart className="h-9 w-9 text-slate-300" />
                  <span>{t.pos.cartEmpty}</span>
                </div>
              ) : (
                cart.map((line, index) => {
                  const pricing = calculateTieredLinePricing(line.product, line.qty);
                  const isRowSelected =
                    effectiveKeypadTarget.type === 'qty' && effectiveKeypadTarget.key === line.key;
                  const displayQty =
                    qtyDraft && qtyDraft.key === line.key ? qtyDraft.value : String(line.qty);

                  return (
                    <div
                      key={line.key}
                      onClick={() => {
                        setKeypadTarget({ type: 'qty', key: line.key });
                        if (qtyDraft?.key !== line.key) setQtyDraft(null);
                      }}
                      className={`py-2 px-1.5 my-0.5 rounded-lg grid grid-cols-12 items-center gap-1.5 cursor-pointer transition-colors ${
                        isRowSelected
                          ? 'bg-emerald-50 ring-1 ring-emerald-500/60'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="col-span-1 text-center font-mono text-[11px] text-slate-400 tabular-nums">
                        {index + 1}
                      </div>

                      <div className="col-span-4 min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {lang === 'ar' ? line.product.name_ar : line.product.name_fr}
                        </div>
                        {pricing.hasPackPricing && (
                          <div className="text-[10px] text-emerald-700 font-medium truncate tabular-nums">
                            {pricing.packsCount} {t.pos.packBadge} (×{pricing.unitsPerPack})
                            {pricing.remainderUnits > 0 && ` + ${formatQty(pricing.remainderUnits)}`}
                          </div>
                        )}
                      </div>

                      <div className="col-span-3 flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setQtyDraft(null);
                            setKeypadTarget({ type: 'qty', key: line.key });
                            updateLineQty(
                              line.key,
                              line.qty - (line.product.allow_decimal ? 0.5 : 1)
                            );
                          }}
                          className="h-6 w-6 rounded border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <CartQtyField
                          value={displayQty}
                          allowDecimal={Boolean(line.product.allow_decimal)}
                          isSelected={isRowSelected}
                          onSelect={() => {
                            setKeypadTarget({ type: 'qty', key: line.key });
                            if (qtyDraft?.key !== line.key) setQtyDraft(null);
                          }}
                          onChangeDraft={(next) => {
                            setKeypadTarget({ type: 'qty', key: line.key });
                            if (next === '' || next.endsWith('.')) {
                              setQtyDraft({ key: line.key, value: next });
                              return;
                            }
                            const parsed = Number.parseFloat(next);
                            if (!Number.isNaN(parsed) && parsed > 0) {
                              const ok = updateLineQty(line.key, parsed);
                              setQtyDraft(ok ? { key: line.key, value: next } : null);
                            } else {
                              setQtyDraft({ key: line.key, value: next });
                            }
                          }}
                          onCommitDraft={() => {
                            if (qtyDraft && qtyDraft.key === line.key) {
                              const parsed = Number.parseFloat(qtyDraft.value);
                              if (!Number.isNaN(parsed) && parsed > 0) {
                                updateLineQty(line.key, parsed);
                              }
                              setQtyDraft(null);
                            }
                          }}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setQtyDraft(null);
                            setKeypadTarget({ type: 'qty', key: line.key });
                            updateLineQty(
                              line.key,
                              line.qty + (line.product.allow_decimal ? 0.5 : 1)
                            );
                          }}
                          className="h-6 w-6 rounded border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="col-span-2 text-end font-mono text-[11px] text-slate-600 tabular-nums">
                        {formatDZD(pricing.unitPriceCents, lang, currency)}
                      </div>

                      <div className="col-span-2 flex items-center justify-end gap-1">
                        <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                          {formatDZD(pricing.lineTotalCents, lang, currency)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setQtyDraft((prev) => (prev?.key === line.key ? null : prev));
                            setCart((prev) => prev.filter((l) => l.key !== line.key));
                          }}
                          className="p-0.5 text-slate-400 hover:text-red-600 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Cart Totals & Checkout Controls */}
            <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-3.5 py-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">{t.total}</span>
                <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {formatDZD(cartTotalCents, lang, currency)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={cart.length === 0 || !activeCashSession || submittingSale}
                  onClick={() => openCheckoutWithMode(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-45 transition-colors"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{t.pos.sellWithPrint}</span>
                </button>
                <button
                  type="button"
                  disabled={cart.length === 0 || !activeCashSession || submittingSale}
                  onClick={() => executeSale(false, cartTotalCents, true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors"
                >
                  <Receipt className="h-3.5 w-3.5 text-slate-600" />
                  <span>{t.pos.sellWithoutPrint}</span>
                </button>
              </div>

              <button
                type="button"
                disabled={cart.length === 0}
                onClick={handleClearCart}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.pos.clearCart}</span>
              </button>
            </div>
          </div>

          {/* Docked POS Numeric Keypad Card (Barcode Entry / Selected Cart Quantity) */}
          <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Calculator className="h-3.5 w-3.5 text-emerald-600" />
                <span className="truncate max-w-[140px]">
                  {effectiveKeypadTarget.type === 'barcode'
                    ? t.pos.keypadTargetBarcode
                    : selectedCartLine
                      ? lang === 'ar'
                        ? selectedCartLine.product.name_ar
                        : selectedCartLine.product.name_fr
                      : t.keypad.title}
                </span>
              </div>

              <span className="font-mono text-xs font-bold text-emerald-700 tabular-nums truncate max-w-[120px]">
                {effectiveKeypadTarget.type === 'barcode'
                  ? searchQuery || '—'
                  : selectedCartLine
                    ? (qtyDraft && qtyDraft.key === selectedCartLine.key
                        ? qtyDraft.value
                        : String(selectedCartLine.qty)) || '0'
                    : '—'}
              </span>

              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px]">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setQtyDraft(null);
                    setKeypadTarget({ type: 'barcode' });
                    searchInputRef.current?.focus();
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors ${
                    effectiveKeypadTarget.type === 'barcode'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Barcode className="h-3 w-3" />
                  <span>{t.pos.keypadTargetBarcode}</span>
                </button>
                <button
                  type="button"
                  disabled={cart.length === 0}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    if (cart.length === 0) return;
                    const fallbackLine = selectedCartLine || cart[cart.length - 1];
                    setKeypadTarget({ type: 'qty', key: fallbackLine.key });
                    setQtyDraft(null);
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors disabled:opacity-40 ${
                    effectiveKeypadTarget.type === 'qty'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Hash className="h-3 w-3" />
                  <span>{t.pos.keypadTargetQty}</span>
                </button>
              </div>
            </div>

            <NumericKeypadPad
              layout="pos4"
              allowDecimal={
                effectiveKeypadTarget.type === 'qty'
                  ? Boolean(selectedCartLine?.product.allow_decimal)
                  : false
              }
              canStepQty={effectiveKeypadTarget.type === 'qty' && Boolean(selectedCartLine)}
              onStepPlus={() => handlePosStepQty(1)}
              onStepMinus={() => handlePosStepQty(-1)}
              clearLabel={t.keypad.clear}
              doneLabel={
                effectiveKeypadTarget.type === 'barcode'
                  ? t.pos.keypadScanDone
                  : t.keypad.done
              }
              decimalTitle={t.keypad.decimalDisabled}
              onKeyPress={handlePosKeypadPress}
              onDone={handlePosKeypadDone}
            />
          </div>
        </div>
      </div>

      {/* Cash Payment Modal (Fixed dimensions with internal scroll) */}
      {showCheckoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={submitSale}
            className="w-full max-w-md h-[min(85vh,620px)] flex flex-col rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden"
          >
            <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-base font-semibold text-slate-900">
                {pendingPrintMode ? t.pos.sellWithPrint : t.pos.sellWithoutPrint}
              </h3>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 flex items-center justify-between">
                <span className="text-sm text-slate-600">{t.total}</span>
                <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {formatDZD(cartTotalCents, lang, currency)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.pos.amountReceived}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  min={String(Math.ceil(cartTotalCents / 100))}
                  required
                  autoFocus
                  value={amountReceivedInput}
                  onKeyDown={blockDecimalKeyDown}
                  onChange={(e) => setAmountReceivedInput(sanitizeIntegerInput(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-lg font-bold focus:border-emerald-600 focus:outline-none tabular-nums"
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setAmountReceivedInput(centsToInput(Math.ceil(cartTotalCents / 100) * 100))
                    }
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium hover:bg-slate-100"
                  >
                    {t.pos.exactAmount}
                  </button>
                  {[500, 1000, 2000, 5000].map((bill) => (
                    <button
                      key={bill}
                      type="button"
                      onClick={() => setAmountReceivedInput(String(bill))}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-medium hover:bg-slate-100 tabular-nums"
                    >
                      {bill}
                    </button>
                  ))}
                </div>
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <NumericKeypadPad
                    allowDecimal={false}
                    clearLabel={t.keypad.clear}
                    decimalTitle={t.keypad.decimalDisabled}
                    compact
                    onKeyPress={(key) =>
                      setAmountReceivedInput((prev) =>
                        applyKeypadKey(prev, key, { allowDecimal: false })
                      )
                    }
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-3 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">{t.pos.changeDue}</span>
                <span
                  className={`font-mono text-lg font-bold tabular-nums ${
                    changeCents >= 0 ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {formatDZD(Math.max(0, changeCents), lang, currency)}
                </span>
              </div>
            </div>

            <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-5 py-3 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {t.cancelBtn}
              </button>
              <button
                type={!pendingPrintMode ? 'submit' : 'button'}
                disabled={submittingSale || changeCents < 0}
                onClick={!pendingPrintMode ? undefined : () => executeSale(false)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 ${
                  !pendingPrintMode
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                }`}
              >
                <Banknote className="h-3.5 w-3.5" />
                <span>{submittingSale ? t.loading : t.pos.completeWithoutPrint}</span>
              </button>
              <button
                type={pendingPrintMode ? 'submit' : 'button'}
                disabled={submittingSale || changeCents < 0}
                onClick={pendingPrintMode ? undefined : () => executeSale(true)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 ${
                  pendingPrintMode
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                }`}
              >
                <Printer className="h-3.5 w-3.5" />
                <span>{submittingSale ? t.loading : t.pos.completeWithPrint}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Thermal Receipt Modal */}
      {completedSale && (
        <ThermalReceiptModal
          sale={completedSale}
          autoPrint={autoPrintReceipt}
          hideChangeDetails={hideReceiptChangeDetails}
          onClose={() => {
            setCompletedSale(null);
            setAutoPrintReceipt(false);
            setHideReceiptChangeDetails(false);
            searchInputRef.current?.focus();
          }}
        />
      )}
    </div>
  );
};
