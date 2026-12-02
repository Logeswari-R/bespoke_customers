import React, { useState, useEffect, useMemo, useRef } from 'react'
import {
  ArrowLeft,
  Heart,
  ShoppingBag,
  Store,
  Zap,
  Check,
  Scissors,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Sparkles,
  Star,
  X,
  Image as ImageIcon,
  ShieldCheck,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import {
  getProducts,
  getSpotlights,
  getShopDetails,
  getVendorPortfolio,
  isProductCustomizable,
  formatImageUrl,
} from '../../services/api'
import {
  notifyContentReady,
  getSavedPage,
  saveCurrentPage,
  clearSavedPage,
  saveLastClickedProduct,
} from '../../utils/scrollRestoration'

export default function ShopPage({
  shop,
  onBack,
  onSelectProduct,
  onAddToCart,
  wishlistIds = [],
  onToggleWishlist,
  cartItems = [],
  onOpenCart,
  onBuyNow,
}) {
  const [shopData, setShopData] = useState(shop)
  const [products, setProducts] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedPortfolioItem, setSelectedPortfolioItem] = useState(null)
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false)

  // Pagination Configuration: Exactly 15 items per page
  const ITEMS_PER_PAGE = 15
  const shopKey = `shop_${shop?.id || 'all'}`
  const [currentPage, setCurrentPage] = useState(() => getSavedPage(shopKey, 1))
  const topRef = useRef(null)
  const prevShopIdRef = useRef(null)

  useEffect(() => {
    if (prevShopIdRef.current === null) {
      prevShopIdRef.current = shop?.id
      return
    }
    if (shop?.id && prevShopIdRef.current !== shop?.id) {
      prevShopIdRef.current = shop?.id
      setCurrentPage(1)
      clearSavedPage(shopKey)
    }
  }, [shop?.id, shopKey])

  useEffect(() => {
    if (products && products.length > 0) {
      notifyContentReady()
    }
  }, [products])

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage)
    saveCurrentPage(shopKey, newPage)
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const totalItems = products.length
  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE
  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, totalItems)
  const paginatedProducts = useMemo(() => {
    return products.slice(startIndex, endIndex)
  }, [products, startIndex, endIndex])

  useEffect(() => {
    if (shop) {
      setShopData((prev) => ({ ...prev, ...shop }))
    }
  }, [shop?.id, shop?.shop_id, shop?.title])

  useEffect(() => {
    let ignore = false
    async function fetchShopProducts() {
      if (!shop) return
      setIsLoading(true)
      try {
        const rawTargetId = String(shop.id || shop.shop_id || '').trim()

        // 1. Fetch spotlights and shops to resolve exact boutique by ID, slug, or vendor ID
        let resolvedShop = shop
        let vendorId = shop.shop_id || shop.id || 1

        try {
          const [spotsRes, allShopsRes] = await Promise.allSettled([
            getSpotlights(),
            fetch('/api/shoplist/view').then((r) => r.json()).catch(() => null),
          ])

          const spots = spotsRes.status === 'fulfilled' && Array.isArray(spotsRes.value) ? spotsRes.value : []
          const allShops =
            allShopsRes.status === 'fulfilled' && allShopsRes.value?.status && Array.isArray(allShopsRes.value.data)
              ? allShopsRes.value.data
              : []

          const targetSlug = rawTargetId.toLowerCase().replace(/[^a-z0-9]/g, '')
          const isNum = /^\d+$/.test(rawTargetId)
          const targetNum = isNum ? Number(rawTargetId) : null

          let found = null

          // Priority 1: Match by exact Vendor ID in registered shops
          if (targetNum !== null) {
            const vendorMatch = allShops.find((v) => Number(v.id) === targetNum || Number(v.shop_id) === targetNum)
            if (vendorMatch) {
              found = {
                id: vendorMatch.id,
                shop_id: vendorMatch.id,
                title: vendorMatch.shop_name || vendorMatch.name || vendorMatch.title,
                shop_name: vendorMatch.shop_name || vendorMatch.name || vendorMatch.title,
                seller_name: vendorMatch.seller_name || null,
                brand_logo: formatImageUrl(vendorMatch.img_path),
                background_image: formatImageUrl(vendorMatch.img_path),
                price: vendorMatch.price || '499',
              }
            }
          }

          // Priority 2: Match by Spotlight ID (16 for Zivara, 17 for DreamWeave, 18 for Lunara, etc.)
          if (!found && targetNum !== null) {
            found = spots.find((s) => Number(s.id) === targetNum)
          }

          // Priority 3: Match by Title / Slug against Spotlights (e.g. "dreamwave", "dreamweave", "zivara", "lunara")
          if (!found && targetSlug) {
            found = spots.find((s) => {
              const titleClean = String(s.title || '').toLowerCase().replace(/[^a-z0-9]/g, '')
              const shopNameClean = String(s.shop_name || '').toLowerCase().replace(/[^a-z0-9]/g, '')
              return (
                titleClean === targetSlug ||
                shopNameClean === targetSlug ||
                titleClean.includes(targetSlug) ||
                (targetSlug.includes('dream') && titleClean.includes('dream')) ||
                (targetSlug.includes('ziv') && titleClean.includes('ziv')) ||
                (targetSlug.includes('lunar') && titleClean.includes('lunar')) ||
                (targetSlug.includes('test') && (titleClean.includes('test') || shopNameClean.includes('test')))
              )
            })
          }

          // Priority 4: Search all vendors by name / slug from /api/shoplist/view
          if (!found) {
            const vendorMatch = allShops.find((v) => {
              const vShopClean = String(v.shop_name || '').toLowerCase().replace(/[^a-z0-9]/g, '')
              const vSellerClean = String(v.seller_name || '').toLowerCase().replace(/[^a-z0-9]/g, '')
              return (
                vShopClean === targetSlug ||
                vSellerClean === targetSlug ||
                vShopClean.includes(targetSlug) ||
                (targetSlug.includes('test') && (vShopClean.includes('test') || vSellerClean.includes('test')))
              )
            })
            if (vendorMatch) {
              found = {
                id: vendorMatch.id,
                shop_id: vendorMatch.id,
                title: vendorMatch.shop_name,
                shop_name: vendorMatch.shop_name,
                seller_name: vendorMatch.seller_name || null,
                brand_logo: formatImageUrl(vendorMatch.img_path),
                background_image: formatImageUrl(vendorMatch.img_path),
                price: vendorMatch.price || '499',
              }
            }
          }

          // Priority 5: Fallback for explicit 'test' boutique if not in active spotlights
          if (!found && targetSlug.includes('test')) {
            found = {
              id: 14,
              shop_id: 19,
              title: 'Test Atelier',
              shop_name: 'The Style Edit',
              price: '100',
            }
          }

          if (found) {
            resolvedShop = { ...found, ...shop, ...found }
            vendorId = found.shop_id || found.id || vendorId
            if (!ignore) {
              setShopData(resolvedShop)
            }
          }
        } catch (e) {
          console.warn('Failed resolving spotlight metadata:', e)
        }

        // 2. Fetch authoritative shop record with description & portfolio images from backend
        let authoritativeShopName = resolvedShop?.shop_name || resolvedShop?.title || 'Boutique'
        try {
          const shopDetails = await getShopDetails(vendorId)
          if (shopDetails && !ignore) {
            authoritativeShopName =
              shopDetails.shop_name ||
              resolvedShop.shop_name ||
              shopDetails.seller_name ||
              resolvedShop.title ||
              'Boutique'
            resolvedShop = {
              ...resolvedShop,
              ...shopDetails,
              shop_name: authoritativeShopName,
              title: authoritativeShopName,
              description: shopDetails.description || resolvedShop.description,
              portfolio:
                shopDetails.portfolio && shopDetails.portfolio.length > 0
                  ? shopDetails.portfolio
                  : resolvedShop.portfolio || [],
              seller_name: shopDetails.seller_name || resolvedShop.seller_name,
              business_address: shopDetails.business_address || resolvedShop.business_address,
              address: shopDetails.address || resolvedShop.address,
              state: shopDetails.state || resolvedShop.state,
              rating: shopDetails.rating || resolvedShop.rating,
              is_customization: shopDetails.is_customization || resolvedShop.is_customization,
            }
            setShopData(resolvedShop)
          }
        } catch (detailErr) {
          console.warn('Failed resolving shop details:', detailErr)
        }

        // Secondary fallback to vendor portfolio if portfolio is still empty
        if ((!resolvedShop.portfolio || resolvedShop.portfolio.length === 0) && !ignore) {
          try {
            const portData = await getVendorPortfolio(vendorId)
            if (portData && !ignore) {
              resolvedShop = {
                ...resolvedShop,
                description: resolvedShop.description || portData.description,
                portfolio: portData.portfolio_images || [],
              }
              setShopData(resolvedShop)
            }
          } catch (portErr) {
            console.warn('Vendor portfolio fallback failed:', portErr)
          }
        }

        const prods = await getProducts({ vendor_id: vendorId })
        if (!ignore) {
          const dynamicShopName =
            resolvedShop.shop_name ||
            authoritativeShopName ||
            resolvedShop.seller_name ||
            'Boutique'
          const enriched = (prods || []).map((p) => ({
            ...p,
            shop_name: dynamicShopName,
            vendor_name: dynamicShopName,
            brand: dynamicShopName,
            vendor: {
              ...(p.vendor || {}),
              shop_name: dynamicShopName,
              seller_name: resolvedShop.seller_name || p.vendor?.seller_name,
            },
          }))
          setProducts(enriched)
        }
      } catch (err) {
        console.error('Error fetching shop products:', err)
      } finally {
        if (!ignore) {
          setIsLoading(false)
          notifyContentReady()
        }
      }
    }
    fetchShopProducts()
    return () => {
      ignore = true
    }
  }, [shop?.id, shop?.shop_id])

  if (!shop && !shopData) return null

  const shopDisplayName =
    shopData?.shop_name ||
    shopData?.seller_name ||
    shopData?.title ||
    `Atelier #${shopData?.shop_id || shopData?.id || ''}`

  useEffect(() => {
    if (shopDisplayName && products.length > 0) {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.shop_name === shopDisplayName && p.vendor_name === shopDisplayName) return p
          return {
            ...p,
            shop_name: shopDisplayName,
            vendor_name: shopDisplayName,
            brand: shopDisplayName,
            vendor: {
              ...(p.vendor || {}),
              shop_name: shopDisplayName,
            },
          }
        })
      )
    }
  }, [shopDisplayName])
  const campaignTitle =
    shopData?.title &&
    shopData.title.toLowerCase().trim() !== shopDisplayName.toLowerCase().trim()
      ? shopData.title
      : null
  const shopDisplayImage =
    shopData?.background_image ||
    shopData?.image ||
    shopData?.cover_image ||
    'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80'

  return (
    <div ref={topRef} className="bg-neutral-50/70 min-h-screen pb-16">
      {/* Top Breadcrumb Bar */}
      <div className="border-b border-neutral-200/80 bg-white py-3">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 font-bold text-theme-primary hover:text-theme-secondary transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home Feed</span>
          </button>
          <span className="text-neutral-500 font-medium">
            Home &rsaquo; Shops In Spotlight &rsaquo;{' '}
            <span className="font-bold text-neutral-900">
              {shopDisplayName}
            </span>
          </span>
        </div>
      </div>

      {/* Boutique Banner Header */}
      <div className="relative h-64 sm:h-80 bg-neutral-900 overflow-hidden flex items-end">
        <img
          src={shopDisplayImage}
          alt={shopDisplayName}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/20" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 w-full flex flex-col sm:flex-row items-center sm:items-end justify-between gap-4">
          <div className="flex items-center gap-4 text-center sm:text-left">
            <div className="w-20 h-20 bg-white rounded-2xl p-2 shadow-xl shrink-0 flex items-center justify-center">
              {shopData?.brand_logo ? (
                <img
                  src={shopData.brand_logo}
                  alt={shopDisplayName}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <Store className="w-8 h-8 text-theme-primary" />
              )}
            </div>

            <div className="text-white">
              <span className="text-xs uppercase tracking-widest text-pink-300 font-bold drop-shadow-xs">
                Boutique in Spotlight
              </span>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white drop-shadow-md mt-0.5">
                {shopDisplayName}
              </h1>
              {shopData?.price && (
                <p className="text-xs text-neutral-200 mt-1 drop-shadow-xs">
                  Curated collections starting from{' '}
                  <span className="font-bold text-white">₹{shopData.price}</span>
                </p>
              )}
            </div>
          </div>

          <span className="text-xs bg-white/20 backdrop-blur-xs text-white px-3 py-1 rounded-full font-bold">
            Verified Boutique Partner
          </span>
        </div>
      </div>

      {/* About the Atelier & Portfolio Lookbook Section */}
      {((shopData?.description && shopData.description.trim()) || (shopData?.portfolio && shopData.portfolio.length > 0)) && (
        <div className="border-b border-neutral-200/80 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              
              {/* Left Column: About & Atelier Story */}
              <div className={`${shopData?.portfolio && shopData.portfolio.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-3 sm:space-y-4`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-pink-50 text-theme-primary border border-pink-100">
                    <Sparkles className="w-3.5 h-3.5" />
                    Atelier Story
                  </span>
                  {shopData?.is_customization === '1' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
                      <Scissors className="w-3 h-3 text-emerald-600" />
                      Custom Tailoring Available
                    </span>
                  )}
                  {shopData?.rating && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                      <Star className="w-3 h-3 fill-amber-400 stroke-amber-400" />
                      <span>{shopData.rating} Rating</span>
                    </span>
                  )}
                  {(shopData?.business_address || shopData?.state || shopData?.address) && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-neutral-100 text-neutral-700">
                      <MapPin className="w-3 h-3 text-neutral-500" />
                      <span>{shopData.business_address || shopData.state || shopData.address}</span>
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-neutral-900 tracking-tight">
                    About {shopDisplayName}
                  </h2>
                  {shopData?.seller_name &&
                    shopData.seller_name.toLowerCase().trim() !==
                      shopDisplayName.toLowerCase().trim() && (
                      <p className="text-xs font-semibold text-neutral-500 mt-0.5">
                        Couturier / Designer: <span className="text-neutral-800">{shopData.seller_name}</span>
                      </p>
                    )}
                </div>

                {shopData?.description && (
                  <div className="relative">
                    <div
                      className={`text-sm text-neutral-600 leading-relaxed space-y-3 font-normal transition-all duration-300 ${
                        !isDescriptionExpanded && shopData.description.length > 320
                          ? 'max-h-24 overflow-hidden relative'
                          : ''
                      }`}
                    >
                      {shopData.description.split(/\n\s*\n/).map((para, pIdx) => (
                        <p key={pIdx} className="leading-relaxed">
                          {para.trim()}
                        </p>
                      ))}
                    </div>

                    {!isDescriptionExpanded && shopData.description.length > 320 && (
                      <div className="absolute bottom-0 left-0 right-0 h-10 bg-gradient-to-t from-white to-transparent pointer-events-none" />
                    )}

                    {shopData.description.length > 320 && (
                      <button
                        type="button"
                        onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-theme-primary hover:text-theme-secondary transition-colors cursor-pointer"
                      >
                        {isDescriptionExpanded ? (
                          <>
                            <span>Read less</span>
                            <ChevronUp className="w-3.5 h-3.5" />
                          </>
                        ) : (
                          <>
                            <span>Read full story</span>
                            <ChevronDown className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Compact Small Lookbook & Portfolio Gallery */}
              {shopData?.portfolio && shopData.portfolio.length > 0 && (
                <div className="lg:col-span-5 bg-neutral-50/80 rounded-2xl p-3 sm:p-4 border border-neutral-200/70">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-theme-primary" />
                      <h3 className="text-xs font-bold text-neutral-800 uppercase tracking-wider">
                        Atelier Lookbook
                      </h3>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-neutral-200 text-neutral-600">
                      {shopData.portfolio.length} Creations
                    </span>
                  </div>

                  <p className="text-[11px] text-neutral-500 mb-2.5">
                    Click any creation to preview full lookbook details.
                  </p>

                  {/* Compact small-size thumbnails */}
                  <div className="grid grid-cols-4 gap-2">
                    {shopData.portfolio.slice(0, 8).map((item, idx) => {
                      const imgUrl = formatImageUrl(item.image_url || item.image)
                      return (
                        <div
                          key={item.id || idx}
                          onClick={() => setSelectedPortfolioItem(item)}
                          className="group relative aspect-square rounded-lg overflow-hidden cursor-pointer bg-neutral-200 shadow-2xs hover:shadow-md transition-all border border-neutral-200/80 hover:border-theme-primary"
                          title={item.title || `${shopDisplayName} Creation #${idx + 1}`}
                        >
                          <img
                            src={imgUrl}
                            alt={item.title || `${shopDisplayName} Lookbook #${idx + 1}`}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <span className="text-[9px] text-white font-bold px-1 text-center line-clamp-1 drop-shadow-xs">
                              View
                            </span>
                          </div>
                          {idx === 7 && shopData.portfolio.length > 8 && (
                            <div className="absolute inset-0 bg-black/65 backdrop-blur-2xs flex items-center justify-center text-white font-bold text-[10px]">
                              +{shopData.portfolio.length - 7}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* Products in Boutique */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <h2 className="text-lg sm:text-xl font-bold text-neutral-900 mb-6">
          Boutique Catalog ({products.length} Products)
        </h2>

        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="aspect-[3/4] bg-neutral-200 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : paginatedProducts.length === 0 ? (
          <div className="text-center py-16 px-4 bg-white rounded-2xl border border-neutral-200/80 shadow-xs max-w-lg mx-auto">
            <Store className="w-12 h-12 text-[#C00078] mx-auto mb-3 opacity-60" />
            <h3 className="text-base font-bold text-neutral-800">No Silhouettes Currently Listed</h3>
            <p className="text-sm text-neutral-500 mt-1">
              {shopDisplayName} is currently preparing new bespoke collections. Please check back soon!
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5 gap-3 sm:gap-4">
            {paginatedProducts.map((p) => {
              const isWishlisted = wishlistIds.map(Number).includes(Number(p.id))
              const price = p.discount_price ?? p.offer_price ?? p.price ?? p.actual_price ?? 499
              const originalPrice = p.original_price ?? p.actual_price ?? price

              const isCustomizable = isProductCustomizable(p)

              return (
                <div
                  key={p.id}
                  id={`product-${p.id}`}
                  data-product-id={p.id}
                  onClick={() => {
                    saveLastClickedProduct(p.id)
                    onSelectProduct({
                      ...p,
                      shop_name: shopDisplayName,
                      vendor_name: shopDisplayName,
                      brand: shopDisplayName,
                    })
                  }}
                  className="group card-luxury overflow-hidden flex flex-col cursor-pointer"
                >
                  <div className="relative aspect-[3/4] bg-neutral-100 overflow-hidden">
                    <img
                      src={p.image || p.img_path}
                      alt={p.product_name}
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-106"
                    />

                    {/* Customizable Badge (Compact, Small & Discreet) */}
                    {isCustomizable && (
                      <div className="absolute top-2 left-2 z-10 pointer-events-none">
                        <span className="inline-flex items-center gap-0.5 text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/90 backdrop-blur-xs text-[#C00078] border border-pink-200/80 shadow-2xs select-none">
                          <Scissors className="w-2.5 h-2.5 text-[#C00078]" />
                          <span>Custom</span>
                        </span>
                      </div>
                    )}

                    {/* Small Offer Percentage Badge */}
                    {p.discount_percentage > 0 && (
                      <div className="absolute top-2 right-9 z-10 pointer-events-none">
                        <span className="bg-[#C00078] text-white text-[8.5px] font-extrabold tracking-tight px-1.5 py-0.5 rounded shadow-2xs">
                          {p.discount_percentage}% OFF
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        if (onToggleWishlist) onToggleWishlist(p)
                      }}
                      className="absolute top-2.5 right-2.5 p-2 rounded-full bg-white/90 shadow-sm"
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${
                          isWishlisted ? 'fill-[var(--theme-primary)] stroke-[var(--theme-primary)]' : 'text-neutral-600'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Product Info Section (Redesigned with Strict Alignment & Tokens) */}
                  <div className="p-4 flex-1 flex flex-col justify-between bg-white text-left">
                    <div className="flex-1 flex flex-col">
                      {/* Row 1: Product name on left corner & Custom badge on right corner */}
                      <div className="flex items-start justify-between gap-2">
                        <h3
                          className="text-[16px] font-semibold text-[#24212A] leading-snug line-clamp-2 text-left group-hover:text-[#C00078] transition-colors break-words flex-1"
                          title={p.product_name || p.name || 'Curated Silhouette'}
                        >
                          {p.product_name || p.name || 'Curated Silhouette'}
                        </h3>

                        {isCustomizable && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C00078] bg-[#FFF1F8] border border-[#F8D4E8] px-2 py-0.5 rounded-[6px] shrink-0 select-none mt-0.5">
                            <Scissors className="w-2.5 h-2.5 text-[#C00078]" />
                            <span>CUSTOM</span>
                          </span>
                        )}
                      </div>

                      {/* Row 2: Vendor / shop name */}
                      <p
                        className="text-[13.5px] font-normal text-[#77717C] text-left truncate mt-1"
                        title={shopDisplayName || p.shop_name || p.vendor?.shop_name || p.vendor_name || p.seller_name}
                      >
                        {shopDisplayName || p.shop_name || p.vendor?.shop_name || p.vendor_name || p.seller_name}
                      </p>
                    </div>

                    {/* 4. Subtle divider & 5. Horizontal Price Layout */}
                    <div className="border-t border-[#F0E5EC] mt-3 pt-3 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="text-[20px] font-bold text-[#C00078] leading-none">
                          ₹{price}
                        </span>
                        {Number(originalPrice) > Number(price) ? (
                          <span className="text-[13.5px] font-normal text-[#999999] line-through leading-none">
                            ₹{originalPrice}
                          </span>
                        ) : null}
                        {p.discount_percentage > 0 && (
                          <span className="inline-flex items-center text-[10.5px] font-bold text-[#C00078] bg-[#FFF1F8] border border-[#F8D4E8] px-1.5 py-0.5 rounded-[5px] leading-none">
                            {p.discount_percentage}% OFF
                          </span>
                        )}
                      </div>
                      {(() => {
                        const prodId = Number(p.product_id || p.id)
                        const targetMatId = p.material_id || p.variant_id || p.selectedMaterialId || null
                        const isInCart = cartItems.some((c) => {
                          const sameProd = Number(c.product_id || c.product?.id || c.id) === prodId
                          if (!sameProd) return false
                          if (targetMatId) {
                            const itemMatId = c.material_id || c.materialId || null
                            if (itemMatId && String(itemMatId) !== String(targetMatId)) return false
                          }
                          return true
                        })
                        return (
                          <div className="flex items-center gap-1.5">
                            {isInCart ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  if (onOpenCart) onOpenCart()
                                }}
                                className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg cursor-pointer shadow-xs flex items-center gap-1 transition-colors"
                                title="In Bag - Go to Bag"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">In Bag</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onAddToCart({
                                    ...p,
                                    shop_name: shopDisplayName,
                                    vendor_name: shopDisplayName,
                                    brand: shopDisplayName,
                                  })
                                }}
                                className="p-2 bg-theme-gradient text-white rounded-lg cursor-pointer shadow-xs flex items-center justify-center"
                                aria-label="Add to bag"
                                title="Add to Bag"
                              >
                                <ShoppingBag className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                const enrichedProduct = {
                                  ...p,
                                  shop_name: shopDisplayName,
                                  vendor_name: shopDisplayName,
                                  brand: shopDisplayName,
                                }
                                if (onBuyNow) {
                                  onBuyNow(enrichedProduct)
                                } else if (onSelectProduct) {
                                  onSelectProduct(enrichedProduct)
                                }
                              }}
                              className="px-2.5 py-1.5 bg-neutral-900 hover:bg-black text-white text-xs font-bold rounded-lg cursor-pointer shadow-xs flex items-center gap-1 transition-colors"
                              title="Buy Now"
                            >
                              <Zap className="w-3 h-3 text-amber-400" />
                              <span>Buy</span>
                            </button>
                          </div>
                        )
                      })()}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Pagination Controls: Exactly 15 items per page */}
          {totalPages > 1 && (
            <div className="mt-8 pt-5 border-t border-neutral-200/80 flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-xs text-neutral-600 font-medium">
                Showing <span className="font-bold text-neutral-900">{startIndex + 1}</span>–
                <span className="font-bold text-neutral-900">{endIndex}</span> of{' '}
                <span className="font-bold text-neutral-900">{totalItems}</span> products
              </p>

              <div className="flex items-center gap-1.5 select-none">
                {/* Previous Button */}
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => handlePageChange(Math.max(1, safePage - 1))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                    safePage <= 1
                      ? 'opacity-40 cursor-not-allowed bg-neutral-100 text-neutral-400'
                      : 'bg-white text-neutral-700 hover:bg-neutral-100 border border-neutral-200 shadow-2xs cursor-pointer'
                  }`}
                  aria-label="Previous Page"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Previous</span>
                </button>

                {/* Page Numbers */}
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
                  const isCurrent = pageNum === safePage
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => handlePageChange(pageNum)}
                      className={`w-8 h-8 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-[#C00078] text-white shadow-xs'
                          : 'bg-white text-neutral-700 hover:bg-neutral-100 border border-neutral-200 hover:border-neutral-300'
                      }`}
                      aria-label={`Go to page ${pageNum}`}
                      aria-current={isCurrent ? 'page' : undefined}
                    >
                      {pageNum}
                    </button>
                  )
                })}

                {/* Next Button */}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => handlePageChange(Math.min(totalPages, safePage + 1))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                    safePage >= totalPages
                      ? 'opacity-40 cursor-not-allowed bg-neutral-100 text-neutral-400'
                      : 'bg-white text-neutral-700 hover:bg-neutral-100 border border-neutral-200 shadow-2xs cursor-pointer'
                  }`}
                  aria-label="Next Page"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
      </div>

      {/* Portfolio Lightbox Modal */}
      {selectedPortfolioItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
          onClick={() => setSelectedPortfolioItem(null)}
        >
          <div
            className="relative bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-theme-primary" />
                <span className="text-xs font-bold text-neutral-800">
                  {shopDisplayName} Lookbook
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPortfolioItem(null)}
                className="p-1 rounded-full text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Image View */}
            <div className="relative aspect-4/3 sm:aspect-16/10 bg-neutral-950 flex items-center justify-center overflow-hidden">
              <img
                src={formatImageUrl(selectedPortfolioItem.image_url || selectedPortfolioItem.image)}
                alt={selectedPortfolioItem.title || 'Lookbook Creation'}
                className="max-h-full max-w-full object-contain"
              />
            </div>

            {/* Description Caption */}
            <div className="p-4 sm:p-5 overflow-y-auto max-h-48 text-xs text-neutral-600 leading-relaxed space-y-2">
              {selectedPortfolioItem.title && (
                <h4 className="font-bold text-sm text-neutral-900">
                  {selectedPortfolioItem.title}
                </h4>
              )}
              {selectedPortfolioItem.description && (
                <p>{selectedPortfolioItem.description}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
