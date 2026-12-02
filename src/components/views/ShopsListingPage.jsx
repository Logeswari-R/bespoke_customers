import React, { useState, useEffect, useMemo } from 'react'
import {
  ArrowLeft,
  Store,
  ArrowRight,
  Star,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react'
import { getAllShops } from '../../services/api'
import { PageLoadingAnimation } from '../animations'
import { notifyContentReady, getSavedPage, saveCurrentPage, saveLastClickedProduct } from '../../utils/scrollRestoration'

export default function ShopsListingPage({
  onBack,
  onSelectShop,
}) {
  const [shops, setShops] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [currentPage, setCurrentPage] = useState(() => getSavedPage('shops_listing', 1))
  const ITEMS_PER_PAGE = 10

  useEffect(() => {
    let ignore = false
    async function loadShops() {
      setIsLoading(true)
      try {
        const data = await getAllShops()
        if (!ignore && Array.isArray(data)) {
          setShops(data)
        }
      } catch (err) {
        console.error('Failed to load shops from API:', err)
      } finally {
        if (!ignore) {
          setIsLoading(false)
          notifyContentReady()
        }
      }
    }
    loadShops()
    return () => {
      ignore = true
    }
  }, [])

  // Sort shops by rating DESC
  const sortedShops = useMemo(() => {
    return [...shops].sort((a, b) => {
      const ratingA = parseFloat(a.rating || a.vendor_rating || 0)
      const ratingB = parseFloat(b.rating || b.vendor_rating || 0)
      return ratingB - ratingA
    })
  }, [shops])

  // Pagination (10 per page)
  const totalPages = Math.ceil(sortedShops.length / ITEMS_PER_PAGE) || 1
  const paginatedShops = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE
    return sortedShops.slice(start, start + ITEMS_PER_PAGE)
  }, [sortedShops, currentPage])

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage)
      saveCurrentPage('shops_listing', newPage)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <div className="bg-neutral-50/70 min-h-screen pb-16">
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
            Home &rsaquo;{' '}
            <span className="font-bold text-neutral-900 uppercase">All Boutiques & Shops</span>
          </span>
        </div>
      </div>

      {/* Hero Header */}
      <div className="bg-white border-b border-neutral-200/80 py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <span className="text-[11px] font-bold uppercase tracking-wider text-theme-gradient">
            Verified Boutiques & Tailoring Ateliers
          </span>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-neutral-900 uppercase mt-1">
            All <span className="text-theme-gradient">Shops & Boutiques</span>
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1 max-w-xl">
            Ranked by customer ratings. Discover verified couture boutiques, tailoring ateliers, and bespoke studios.
          </p>
        </div>
      </div>

      {/* Shops Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isLoading ? (
          <PageLoadingAnimation
            message="Loading all boutiques..."
            subMessage="Discovering curated couture shops & partners"
            minHeight="min-h-[40vh]"
          />
        ) : sortedShops.length === 0 ? (
          <div className="min-h-[30vh] flex flex-col items-center justify-center bg-white rounded-2xl border border-neutral-200 p-8 text-center">
            <Store className="w-12 h-12 text-neutral-300 mb-3" />
            <h3 className="text-base font-bold text-neutral-800">No boutiques found</h3>
            <button
              onClick={onBack}
              className="mt-4 px-4 py-2 btn-theme text-xs cursor-pointer"
            >
              Back to Home
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedShops.map((shop) => {
                const ratingVal = parseFloat(shop.rating || shop.vendor_rating || 5.0).toFixed(1)
                const shopImg =
                  shop.background_image ||
                  shop.image ||
                  shop.img_path ||
                  shop.cover_image ||
                  'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=600&q=80'

                return (
                  <div
                    key={shop.id || shop.shop_id}
                    id={`shop-${shop.id || shop.shop_id}`}
                    data-shop-id={shop.id || shop.shop_id}
                    onClick={() => {
                      saveLastClickedProduct(`shop-${shop.id || shop.shop_id}`)
                      onSelectShop && onSelectShop(shop)
                    }}
                    className="group relative bg-white rounded-2xl border border-neutral-200/90 overflow-hidden shadow-xs hover:shadow-xl transition-all cursor-pointer flex flex-col"
                  >
                    <div className="relative aspect-[16/10] bg-neutral-100 overflow-hidden">
                      <img
                        src={shopImg}
                        alt={shop.title || shop.shop_name}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-106"
                        onError={(e) => {
                          e.target.src =
                            'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=600&q=80'
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                      {/* Prominent Rating Badge at Top Right */}
                      <div className="absolute top-3 right-3 z-10">
                        <span className="inline-flex items-center gap-1.5 bg-black/80 backdrop-blur-md text-white font-bold text-xs px-2.5 py-1 rounded-full border border-white/10 shadow-lg">
                          <Star className="w-3.5 h-3.5 fill-amber-400 stroke-amber-400" />
                          <span>{ratingVal}</span>
                        </span>
                      </div>

                      {/* Verified Badge at Top Left */}
                      <div className="absolute top-3 left-3 z-10">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-white/95 backdrop-blur-xs text-neutral-900 px-2 py-0.5 rounded-md shadow-xs">
                          <ShieldCheck className="w-3 h-3 text-emerald-600" />
                          Verified
                        </span>
                      </div>

                      {/* Brand Logo if available */}
                      {shop.brand_logo && (
                        <div className="absolute bottom-12 left-3 w-10 h-10 rounded-full bg-white p-1 shadow-md border border-white/20 overflow-hidden">
                          <img
                            src={shop.brand_logo}
                            alt="Logo"
                            className="w-full h-full object-cover rounded-full"
                          />
                        </div>
                      )}

                      <div className="absolute bottom-3 left-3 right-3 text-white">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-pink-300 drop-shadow-xs">
                          Bespoke Boutique
                        </span>
                        <h3 className="text-base font-bold text-white drop-shadow-sm group-hover:text-pink-200 transition-colors">
                          {shop.shop_name || shop.title || 'Bespoke Boutique'}
                        </h3>
                      </div>
                    </div>

                    <div className="p-4 flex items-center justify-between text-xs">
                      <span className="font-semibold text-neutral-600">
                        Custom Tailoring & Ready Wear
                      </span>
                      <span className="font-bold text-theme-primary inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                        <span>Visit Shop</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Pagination Section (10 per page) */}
            {sortedShops.length > 0 && (
              <div className="mt-12 pt-6 border-t border-neutral-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
                <div className="text-neutral-500 font-medium">
                  Showing <span className="font-bold text-neutral-900">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to{' '}
                  <span className="font-bold text-neutral-900">
                    {Math.min(currentPage * ITEMS_PER_PAGE, sortedShops.length)}
                  </span>{' '}
                  of <span className="font-bold text-neutral-900">{sortedShops.length}</span> Registered Boutiques
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage === 1}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous</span>
                    </button>

                    <div className="flex items-center gap-1">
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => handlePageChange(pageNum)}
                          className={`w-8 h-8 rounded-lg font-bold text-xs transition-colors cursor-pointer ${
                            currentPage === pageNum
                              ? 'btn-theme text-white shadow-md'
                              : 'bg-white text-neutral-700 hover:bg-neutral-100 border border-neutral-200'
                          }`}
                        >
                          {pageNum}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage === totalPages}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
