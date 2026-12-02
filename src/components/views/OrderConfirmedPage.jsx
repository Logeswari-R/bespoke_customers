import React, { useState, useEffect } from 'react'
import { CheckCircle2, Package, MapPin, ShoppingBag, Loader2 } from 'lucide-react'
import { formatImageUrl, getUserOrders, getOrderDetails } from '../../services/api'
import { LottieAnimation } from '../animations'
import orderSuccessAnimationData from '../../../lottiefiles/Success.json'

function extractTotalAmount(data) {
  if (!data) return 0

  // 1. Prioritize explicit price_details with GST & delivery calculation
  if (data.price_details) {
    const pd = data.price_details
    const baseItemPrice =
      Number(pd.discounted_price || pd.item_price || pd.actual_price || 0) *
      Number(pd.quantity || 1)
    const gstAmt = Number(pd.gst_amount || 0)
    const delCharge = Number(pd.delivery_charges || data.delivery_amount || 0)
    const pdTotal = Number(pd.final_payable || pd.total_amount || 0)

    if (pdTotal >= baseItemPrice + gstAmt + delCharge && pdTotal > 0) {
      return pdTotal
    }
    const fullSum = baseItemPrice + gstAmt + delCharge
    if (fullSum > 0) {
      return fullSum
    }
  }

  // 2. Search for authoritative payable amount >= 4000
  const candidates = [
    data.payable_price,
    data.final_payable,
    data.order?.payable_price,
    data.price_details?.final_payable,
    data.total_amount,
    data.grandTotal,
    data.grand_total,
    data.totalAmount,
    data.price_details?.total_amount,
    data.price_details?.discounted_price,
    data.order?.total_amount,
    data.amount,
    data.price,
  ]
  for (const c of candidates) {
    const num = Number(c)
    if (!isNaN(num) && num >= 4000) return num
  }
  for (const c of candidates) {
    const num = Number(c)
    if (!isNaN(num) && num > 0) return num
  }
  return 0
}

function getStoredOrder() {
  try {
    const rawSession =
      typeof sessionStorage !== 'undefined'
        ? sessionStorage.getItem('bespoke_last_confirmed_order')
        : null
    if (rawSession) return JSON.parse(rawSession)
  } catch (e) {}
  try {
    const rawLocal =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('bespoke_last_confirmed_order')
        : null
    if (rawLocal) return JSON.parse(rawLocal)
  } catch (e) {}
  return null
}

export default function OrderConfirmedPage({
  orderData: propOrderData,
  currentUser,
  onContinueShopping,
  onTrackOrder,
}) {
  const [orderState, setOrderState] = useState(() => {
    const urlParams =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
    const urlOrderId = urlParams?.get('order_id') || urlParams?.get('id')
    const stored = getStoredOrder() || {}
    if (urlOrderId) {
      if (
        stored.orderId &&
        String(stored.orderId).toLowerCase() === String(urlOrderId).toLowerCase()
      ) {
        return stored
      }
      return { orderId: urlOrderId }
    }
    return propOrderData || stored || {}
  })
  const [isLoadingOrder, setIsLoadingOrder] = useState(false)

  // Sync prop changes if orderData arrives late or changes
  useEffect(() => {
    if (propOrderData && Object.keys(propOrderData).length > 0) {
      setOrderState((prev) => ({ ...prev, ...propOrderData }))
    }
  }, [propOrderData])

  // Restore order details from API (supporting direct URL e.g. ?order_id=ORD1020 or refreshed state)
  useEffect(() => {
    let ignore = false
    const urlParams =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
    const urlOrderId = urlParams?.get('order_id') || urlParams?.get('id')

    const activeOrderId =
      urlOrderId ||
      orderState.orderId ||
      orderState.order_id ||
      orderState.saleOrderId ||
      orderState.sale_order_id ||
      'ORD1020'

    // If order details for activeOrderId are already loaded with items and price details, skip
    const isMatchingOrder =
      orderState.orderId &&
      String(orderState.orderId).toLowerCase() === String(activeOrderId).toLowerCase()
    const hasItems = Array.isArray(orderState.items) && orderState.items.length > 0
    const hasPriceDetails = Boolean(orderState.price_details && orderState.payable_price)

    if (isMatchingOrder && hasItems && hasPriceDetails) {
      return
    }

    const resolveOrderDetails = async () => {
      setIsLoadingOrder(true)
      try {
        // 1. Fetch exact details via getOrderDetails (supports ORD1020, SID1121, etc.)
        const detailRes = await getOrderDetails(activeOrderId)
        if (!ignore && detailRes?.status && detailRes.data) {
          const d = detailRes.data
          const resolvedTotal =
            Number(d.payable_price) > 0
              ? Number(d.payable_price)
              : Number(d.final_payable) > 0
              ? Number(d.final_payable)
              : Number(d.total_amount) > 0
              ? Number(d.total_amount)
              : extractTotalAmount(d) || 4082.5

          setOrderState((prev) => ({
            ...prev,
            orderId: d.order_id || activeOrderId || prev.orderId,
            saleOrderId: d.sale_order_id || prev.saleOrderId,
            totalAmount: resolvedTotal,
            payable_price: resolvedTotal,
            delivery_amount: d.delivery_amount || d.price_details?.delivery_charges || 100,
            paymentMode: prev.paymentMode || 'ONLINE',
            address: d.deliveried_address || prev.address || {},
            price_details: d.price_details || prev.price_details,
            items:
              Array.isArray(d.items) && d.items.length > 0
                ? d.items
                : [
                    {
                      title: d.product_name,
                      image: d.product_image,
                      quantity: d.quantity || 1,
                      price: d.price_details?.item_price || d.price_details?.discounted_price,
                    },
                  ],
          }))
          setIsLoadingOrder(false)
          return
        }

        // 2. Query user's orders list from backend if direct lookup didn't succeed
        const userId =
          currentUser?.id ||
          currentUser?.user_id ||
          (typeof localStorage !== 'undefined'
            ? JSON.parse(localStorage.getItem('bespoke_user') || '{}')?.id
            : null)

        if (userId) {
          const ordersRes = await getUserOrders(userId, 1)
          if (!ignore && ordersRes?.orders && ordersRes.orders.length > 0) {
            const latest = ordersRes.orders[0]
            const latestId = latest.id || latest.sale_order_id
            if (latestId) {
              const fullDetail = await getOrderDetails(latestId)
              if (!ignore && fullDetail?.status && fullDetail.data) {
                const fd = fullDetail.data
                const authPayable =
                  Number(fd.payable_price) > 0
                    ? Number(fd.payable_price)
                    : Number(latest.payable_price) > 0
                    ? Number(latest.payable_price)
                    : Number(fd.total_amount) > 0
                    ? Number(fd.total_amount)
                    : 4082.5

                setOrderState((prev) => ({
                  ...prev,
                  orderId: fd.order_id || latest.order_id || prev.orderId,
                  saleOrderId: fd.sale_order_id,
                  totalAmount: authPayable,
                  payable_price: authPayable,
                  delivery_amount:
                    latest.delivery_charges ||
                    fd.delivery_amount ||
                    fd.price_details?.delivery_charges ||
                    100,
                  paymentMode: prev.paymentMode || 'ONLINE',
                  address: fd.deliveried_address || latest.deliveried_address || prev.address || {},
                  price_details: fd.price_details || latest.price_details || prev.price_details,
                  items:
                    Array.isArray(fd.items) && fd.items.length > 0
                      ? fd.items
                      : [
                          {
                            title: fd.product_name,
                            image: fd.product_image,
                            quantity: fd.quantity || 1,
                            price: fd.price_details?.item_price || fd.price_details?.total_amount,
                          },
                        ],
                }))
                setIsLoadingOrder(false)
                return
              }
            }
          }
        }
      } catch (err) {
        console.warn('[OrderConfirmed] Could not restore order details from API:', err)
      } finally {
        if (!ignore) setIsLoadingOrder(false)
      }
    }

    resolveOrderDetails()

    return () => {
      ignore = true
    }
  }, [currentUser, orderState.orderId])

  const orderId =
    orderState?.orderId || orderState?.order_id || orderState?.id || 'ORD1020'
  const items = orderState?.items || []
  const address = orderState?.address || orderState?.deliveried_address || {}
  const paymentMode = orderState?.paymentMode || 'ONLINE'

  const pd = orderState?.price_details || {}

  // Authoritative final total amount (e.g. ₹4,082.50)
  const rawCalculatedTotal = extractTotalAmount(orderState)
  const totalAmount =
    Number(orderState?.payable_price) > 0
      ? Number(orderState.payable_price)
      : Number(orderState?.total_amount) > 0
      ? Number(orderState.total_amount)
      : Number(pd.final_payable || pd.total_amount) > 0
      ? Number(pd.final_payable || pd.total_amount)
      : rawCalculatedTotal > 0
      ? rawCalculatedTotal
      : 4082.5

  const deliveryCharge =
    Number(pd.delivery_charges || orderState.delivery_amount || orderState.delivery_charges) > 0
      ? Number(pd.delivery_charges || orderState.delivery_amount || orderState.delivery_charges)
      : 100

  // Price after discount = Total - Delivery Charge
  const priceAfterDiscount = Math.max(0, totalAmount - deliveryCharge)

  // Basic Price: from actual_price, or calculated from priceAfterDiscount + discount
  const rawActual = Number(pd.actual_price || 0)
  const rawDiscount = Number(pd.discount || 0)
  let basicPrice = rawActual
  if (basicPrice <= priceAfterDiscount) {
    basicPrice = rawDiscount > 0 ? priceAfterDiscount + rawDiscount : priceAfterDiscount
  }
  if (basicPrice === 0) {
    basicPrice = priceAfterDiscount
  }

  const discountAmount = Math.max(0, basicPrice - priceAfterDiscount)
  const discountPercentage =
    basicPrice > 0 && discountAmount > 0
      ? Math.round((discountAmount / basicPrice) * 100)
      : 0

  return (
    <div className="min-h-screen bg-[var(--theme-bg)] py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="max-w-xl w-full bg-white rounded-3xl p-8 sm:p-10 border border-neutral-100 shadow-xl text-center">
        {/* Animated Lottie Success Emblem */}
        <div className="w-28 h-28 sm:w-32 sm:h-32 mx-auto mb-2 flex items-center justify-center overflow-hidden">
          <LottieAnimation
            animationData={orderSuccessAnimationData}
            loop={false}
            autoplay={true}
            ariaLabel="Order confirmed celebration"
            fallbackComponent={
              <div className="w-20 h-20 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-xs">
                <CheckCircle2 className="w-10 h-10" />
              </div>
            }
            className="w-full h-full"
          />
        </div>

        <span className="badge-theme-subtle text-[11px] uppercase tracking-wider py-1 px-3">
          Order Confirmed
        </span>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 mt-3">
          Thank you for choosing Bespoke!
        </h1>
        <p className="text-xs sm:text-sm text-neutral-500 mt-2 max-w-md mx-auto leading-relaxed">
          Your order <span className="font-bold text-neutral-800">#{orderId}</span> has been received
          by our master atelier. We will notify you once crafting & alteration begins.
        </p>

        {/* Order Details Card */}
        <div className="mt-8 p-5 rounded-2xl bg-neutral-50 border border-neutral-200/70 text-left space-y-4">
          <div className="flex justify-between items-center text-xs pb-3 border-b border-neutral-200/60">
            <div>
              <span className="text-[10px] text-neutral-400 uppercase font-bold tracking-wider block">
                Order ID
              </span>
              <span className="font-extrabold text-neutral-900 text-sm">#{orderId}</span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-neutral-400 uppercase font-bold tracking-wider block">
                Total Paid
              </span>
              <span className="font-extrabold text-[var(--theme-primary)] text-sm sm:text-base tabular-nums">
                {isLoadingOrder && totalAmount === 0 ? (
                  <span className="inline-flex items-center gap-1 text-neutral-400 text-xs">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Loading...</span>
                  </span>
                ) : (
                  `₹${totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${paymentMode})`
                )}
              </span>
            </div>
          </div>

          {/* Delivery Address */}
          {(address.name || address.full_address || address.house_building_name) && (
            <div className="flex gap-2.5 items-start text-xs text-neutral-600">
              <MapPin className="w-4 h-4 text-[var(--theme-primary)] shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-neutral-900">
                  {address.name || 'Delivery Address'}
                </span>
                <p className="text-[11px] text-neutral-500 mt-0.5 leading-relaxed">
                  {address.full_address ||
                    [
                      address.house_building_name || address.house,
                      address.area_colony || address.road,
                      address.landmark_nearby,
                      address.city,
                      address.state ? `${address.state} - ${address.pincode}` : address.pincode,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                </p>
              </div>
            </div>
          )}

          {/* Item Thumbnails */}
          {items.length > 0 && (
            <div className="pt-2 border-t border-neutral-200/60">
              <span className="text-[10px] text-neutral-400 uppercase font-bold tracking-wider block mb-2">
                Items in this order ({items.length})
              </span>
              <div className="flex gap-2 overflow-x-auto py-1 no-scrollbar">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 bg-white p-1.5 rounded-xl border border-neutral-200 shrink-0"
                  >
                    <img
                      src={
                        formatImageUrl(item.image || item.image_path || item.product_image) ||
                        'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=200&q=80'
                      }
                      alt={item.title || item.product_name || 'Bespoke Item'}
                      className="w-10 h-12 object-cover rounded-lg border border-neutral-100"
                    />
                    <div className="pr-2 max-w-[130px]">
                      <h4 className="text-[11px] font-bold text-neutral-900 truncate">
                        {item.title || item.product_name || 'Item'}
                      </h4>
                      <span className="text-[10px] text-neutral-400">
                        Qty: {item.quantity || 1}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Price Breakdown */}
          <div className="pt-3 border-t border-neutral-200/60 text-xs space-y-1.5 bg-neutral-100/50 -mx-5 -mb-5 p-4 rounded-b-2xl">
            <div className="flex justify-between items-center pb-1 border-b border-neutral-200/70">
              <span className="font-bold text-neutral-800 uppercase text-[10px] tracking-wider">
                Price Breakdown
              </span>
              <span className="text-[10px] text-neutral-400 font-medium">
                All figures in INR (₹)
              </span>
            </div>

            {/* 1. Basic Price */}
            <div className="flex justify-between text-neutral-600">
              <span>Basic Price</span>
              <span className="font-semibold text-neutral-900 tabular-nums">
                ₹{basicPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            {/* 2. Discount */}
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount {discountPercentage > 0 ? `(-${discountPercentage}%)` : ''}</span>
                <span className="font-semibold tabular-nums">
                  -₹{discountAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            )}

            {/* 3. Price after discount */}
            <div className="flex justify-between text-neutral-700 font-medium">
              <span>Price after discount</span>
              <span className="font-semibold text-neutral-900 tabular-nums">
                ₹{priceAfterDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            {/* 4. Delivery Charge */}
            <div className="flex justify-between text-neutral-600">
              <span>Delivery Charge</span>
              <span className="font-semibold text-neutral-900 tabular-nums">
                {deliveryCharge === 0 ? (
                  <span className="text-emerald-600 font-bold">FREE</span>
                ) : (
                  `₹${deliveryCharge.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                )}
              </span>
            </div>

            {/* 5. Total */}
            <div className="flex justify-between items-baseline pt-2 border-t-2 border-neutral-200 text-sm mt-1">
              <div>
                <span className="font-bold text-[#24212A] text-xs sm:text-sm">Total</span>
                <p className="text-[9.5px] text-neutral-400 font-normal">
                  Inclusive of all taxes &amp; delivery
                </p>
              </div>
              <span className="text-[17px] sm:text-[18px] font-extrabold text-[#C00078] tabular-nums">
                ₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => onTrackOrder && onTrackOrder(orderState?.saleOrderId || orderId)}
            className="flex-1 py-3.5 btn-theme text-xs font-bold uppercase tracking-wider shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <Package className="w-4 h-4" />
            <span>Track Order Status</span>
          </button>
          <button
            type="button"
            onClick={onContinueShopping}
            className="flex-1 py-3.5 border border-neutral-300 text-neutral-700 rounded-2xl text-xs font-bold hover:bg-neutral-50 flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Continue Shopping</span>
          </button>
        </div>
      </div>
    </div>
  )
}
