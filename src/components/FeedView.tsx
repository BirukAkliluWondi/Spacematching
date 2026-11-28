'use client';

import React, { useState, useMemo } from 'react';
import { ALL_ADDIS_NEIGHBORHOODS, MINI_APP_QUICK_LOCATIONS, locationsOverlap } from '@/lib/locations';
import {
  Search,
  Heart,
  MapPin,
  Sparkles,
  ArrowUpDown,
  Filter,
  Home,
  Building2,
  Users,
  ShoppingBag,
  User,
  Plus,
  Clock,
  ArrowRight,
  ShieldCheck,
  Star,
  Unlock,
  Store,
  Layers,
  CheckCircle2,
  PhoneCall,
  Sparkle,
  UserCheck,
  ShieldAlert,
} from 'lucide-react';

export interface SpaceSummary {
  id: string;
  title: string;
  description: string;
  price_per_month: number;
  unlock_fee: number;
  neighborhood: string;
  amenities: string[];
  rules: string[];
  status: string;
  contact_name: string;
  created_at: string;
  space_images: Array<{
    id: string;
    image_path: string;
    display_order: number;
  }>;
}

export interface RoommateSeekerSummary {
  id: string;
  display_code?: string;
  display_name?: string;
  first_name: string;
  preferred_subcity: string[];
  my_gender: string;
  preferred_gender: string;
  budget_max: number;
  lifestyle_bio: string;
  fayda_status: 'unverified' | 'pending' | 'verified' | 'rejected';
  unlock_fee: number;
  created_at: string;
}

interface FeedViewProps {
  spaces: SpaceSummary[];
  seekers?: RoommateSeekerSummary[];
  isLoading: boolean;
  fetchError?: string | null;
  onRetry?: () => void;
  onSelectSpace: (spaceId: string) => void;
  botUsername?: string;
  onOpenFaydaModal?: () => void;
  faydaStatus?: string;
}

export function FeedView({
  spaces,
  seekers = [],
  isLoading,
  fetchError,
  onRetry,
  onSelectSpace,
  botUsername = 'Spacematchaddis_bot',
  onOpenFaydaModal,
  faydaStatus = 'unverified',
}: FeedViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMainTab, setActiveMainTab] = useState<'seekers' | 'spaces'>('seekers');
  const [sortOrder, setSortOrder] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');
  const [activeTab, setActiveTab] = useState<'home' | 'wishlist' | 'orders' | 'account'>('home');
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [selectedSubcityFilter, setSelectedSubcityFilter] = useState<string>('All');

  const openBotUrl = (e: React.MouseEvent, url: string) => {
    if (faydaStatus !== 'verified') {
      e.preventDefault();
      e.stopPropagation();
      onOpenFaydaModal?.();
      return;
    }
    const tg = typeof window !== 'undefined' ? (window as any).Telegram?.WebApp : null;
    if (tg && typeof tg.openTelegramLink === 'function') {
      e.preventDefault();
      e.stopPropagation();
      try {
        tg.openTelegramLink(url);
      } catch {
        window.open(url, '_blank');
      }
    }
  };

  const handleGatedAction = (e: React.MouseEvent) => {
    if (faydaStatus !== 'verified') {
      e.preventDefault();
      e.stopPropagation();
      onOpenFaydaModal?.();
      return false;
    }
    return true;
  };

  const toggleSave = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const filteredSeekers = useMemo(() => {
    let list = [...seekers];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (s) =>
          s.first_name.toLowerCase().includes(q) ||
          s.lifestyle_bio.toLowerCase().includes(q) ||
          locationsOverlap([q], s.preferred_subcity)
      );
    }

    if (selectedSubcityFilter !== 'All') {
      list = list.filter((s) =>
        locationsOverlap([selectedSubcityFilter], s.preferred_subcity)
      );
    }

    if (sortOrder === 'price_asc') {
      list.sort((a, b) => a.budget_max - b.budget_max);
    } else if (sortOrder === 'price_desc') {
      list.sort((a, b) => b.budget_max - a.budget_max);
    } else {
      list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }

    return list;
  }, [seekers, searchQuery, selectedSubcityFilter, sortOrder]);

  const filteredSpaces = useMemo(() => {
    let list = [...spaces];

    if (activeTab === 'wishlist') {
      list = list.filter((item) => savedIds.includes(item.id));
    }

    if (selectedSubcityFilter !== 'All') {
      list = list.filter((item) => locationsOverlap([selectedSubcityFilter], [item.neighborhood || '']));
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          locationsOverlap([q], [item.neighborhood || '']) ||
          item.description.toLowerCase().includes(q)
      );
    }

    if (sortOrder === 'price_asc') {
      list.sort((a, b) => Number(a.price_per_month) - Number(b.price_per_month));
    } else if (sortOrder === 'price_desc') {
      list.sort((a, b) => Number(b.price_per_month) - Number(a.price_per_month));
    } else {
      list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }

    return list;
  }, [spaces, searchQuery, selectedSubcityFilter, sortOrder, activeTab, savedIds]);

  const cleanBotUrl = `https://t.me/${botUsername.replace('@', '')}`;

  return (
    <div className="min-h-screen bg-[#080D1A] text-slate-100 pb-32 selection:bg-[#0088CC] selection:text-white relative overflow-hidden">
      {/* Ambient Background Glowing Orbs */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-[#0088CC]/15 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/3 right-0 w-80 h-80 bg-blue-600/15 rounded-full blur-[100px] pointer-events-none" />

      {/* Top Header */}
      <header className="sticky top-0 z-30 luxury-header px-4 pt-4 pb-3 space-y-3 backdrop-blur-xl bg-[#080D1A]/85 border-b border-[#0088CC]/20">
        {/* Top Row: Brand & Post Seeker Action */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0088CC] text-white flex items-center justify-center font-black text-lg shadow-lg shadow-[#0088CC]/30">
              SM
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="font-black text-base tracking-tight text-white">SpaceMatch</h1>
                <span className="px-2 py-0.5 rounded-full bg-[#0088CC]/20 border border-[#0088CC]/40 text-[9px] font-bold text-[#0088CC]">
                  Roommate-First
                </span>
              </div>
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[#0088CC]" />
                <span>Addis Ababa • Verified Fayda ID</span>
              </p>
            </div>
          </div>

          <a
            href={`${cleanBotUrl}?start=seeker_flow`}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => openBotUrl(e, `${cleanBotUrl}?start=seeker_flow`)}
            className="px-3 py-2 rounded-xl bg-gradient-to-r from-[#0088CC] via-[#0099FF] to-[#00B4D8] hover:opacity-95 text-white font-black text-[11px] shadow-lg shadow-[#0088CC]/35 transition-all active:scale-95 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span>Post / ለጥፍ</span>
          </a>
        </div>

        {/* Primary Tab Toggle (Roommate Seekers vs Spaces to Rent) */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-white/[0.06] border border-white/10 text-xs font-bold">
          <button
            onClick={() => setActiveMainTab('seekers')}
            className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeMainTab === 'seekers'
                ? 'bg-gradient-to-r from-[#0088CC] via-[#0099FF] to-[#00B4D8] text-white shadow-lg shadow-[#0088CC]/30 font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Seekers / አጋሮች ({seekers.length})</span>
          </button>

          <button
            onClick={() => setActiveMainTab('spaces')}
            className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeMainTab === 'spaces'
                ? 'bg-gradient-to-r from-[#0088CC] via-[#0099FF] to-[#00B4D8] text-white shadow-lg shadow-[#0088CC]/30 font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>Spaces / ክፍሎች ({spaces.length})</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeMainTab === 'seekers'
                ? 'Search sub-city, bio, or preferred roommate...'
                : 'Search sub-city, price, or room type...'
            }
            className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white/[0.05] border border-[#0088CC]/30 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0088CC]/60 focus:border-[#0088CC] backdrop-blur-xl transition-all shadow-inner"
          />
        </div>

        {/* Sub-city Quick Filter Chips & Sort Control */}
        <div className="flex items-center gap-2 pt-1 pb-1">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar flex-1">
            {MINI_APP_QUICK_LOCATIONS.map((sub) => {
              const isActive = selectedSubcityFilter === sub;
              return (
                <button
                  key={sub}
                  onClick={() => setSelectedSubcityFilter(sub)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1 ${
                    isActive
                      ? 'bg-gradient-to-r from-[#0088CC] to-[#00A3FF] text-white shadow-md shadow-[#0088CC]/30 font-bold'
                      : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] border border-white/[0.06]'
                  }`}
                >
                  <MapPin className="w-3 h-3" />
                  <span>{sub}</span>
                </button>
              );
            })}
          </div>
          <select
            aria-label="All Addis neighborhoods"
            value={ALL_ADDIS_NEIGHBORHOODS.includes(selectedSubcityFilter as typeof ALL_ADDIS_NEIGHBORHOODS[number]) ? selectedSubcityFilter : 'All'}
            onChange={(e) => setSelectedSubcityFilter(e.target.value)}
            className="shrink-0 max-w-[140px] bg-white/[0.06] border border-white/15 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0088CC]/60"
          >
            <option value="All" className="bg-[#0D1424] text-white">All 79 Areas</option>
            {ALL_ADDIS_NEIGHBORHOODS.map((area) => (
              <option key={area} value={area} className="bg-[#0D1424] text-white">
                {area}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort listings"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'price_asc' | 'price_desc')}
            className="shrink-0 bg-white/[0.06] border border-white/15 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0088CC]/60"
          >
            <option value="newest" className="bg-[#0D1424] text-white">Newest</option>
            <option value="price_asc" className="bg-[#0D1424] text-white">Lowest Price</option>
            <option value="price_desc" className="bg-[#0D1424] text-white">Highest Price</option>
          </select>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="px-4 pt-4 space-y-4 relative z-10">
        {fetchError && (
          <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-between gap-3">
            <span className="text-xs text-rose-200">{fetchError}</span>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="px-3 py-1.5 rounded-xl bg-rose-500/30 hover:bg-rose-500/40 text-xs font-bold text-white shrink-0"
              >
                Retry / ድጋሚ ሞክር
              </button>
            )}
          </div>
        )}
        {/* Fayda ID Verification Gate / Status Banner */}
        {faydaStatus !== 'verified' ? (
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-blue-500/15 to-[#0088CC]/15 border border-amber-500/35 flex items-center justify-between gap-3 shadow-lg backdrop-blur-xl">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-white leading-tight">Fayda Verification Required</p>
                <p className="text-[10px] text-slate-300">Verify your ID to post profiles and unlock contacts</p>
              </div>
            </div>
            <button
              onClick={onOpenFaydaModal}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-[#0088CC] hover:opacity-95 text-slate-950 font-black text-[11px] shadow-md shrink-0 flex items-center gap-1 active:scale-95 transition-all"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Scan QR</span>
            </button>
          </div>
        ) : (
          <div className="px-3.5 py-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between text-xs backdrop-blur-md">
            <div className="flex items-center gap-2 text-emerald-400 font-semibold text-[11px]">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Fayda Verified Resident · Full Access</span>
            </div>
            <span className="text-[10px] text-emerald-300 font-black bg-emerald-500/20 px-2 py-0.5 rounded-md border border-emerald-500/30">
              VERIFIED
            </span>
          </div>
        )}

        {activeMainTab === 'seekers' ? (
          /* ================================================================= */
          /* PRIMARY TAB: ROOMMATE SEEKERS                                     */
          /* ================================================================= */
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Showing <strong>{filteredSeekers.length}</strong> verified roommate seekers</span>
              <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/15 px-2 py-0.5 rounded-md border border-emerald-500/30">
                Fayda Verified First
              </span>
            </div>

            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((idx) => (
                  <div key={idx} className="luxury-card rounded-3xl p-4 animate-pulse space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-white/10" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3.5 w-32 bg-white/10 rounded" />
                        <div className="h-2.5 w-44 bg-white/5 rounded" />
                      </div>
                    </div>
                    <div className="h-10 bg-white/5 rounded-xl" />
                  </div>
                ))}
              </div>
            ) : filteredSeekers.length === 0 ? (
              <div className="py-16 text-center space-y-3 luxury-card rounded-3xl p-6 text-slate-300">
                <Users className="w-10 h-10 text-[#0088CC] mx-auto" />
                <h4 className="font-black text-base text-white">No Roommate Seekers Found / አጋር አልተገኘም</h4>
                <p className="text-xs text-slate-400">Be the first to post your roommate preference on the channel!</p>
                <a
                  href={`${cleanBotUrl}?start=seeker_flow`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => openBotUrl(e, `${cleanBotUrl}?start=seeker_flow`)}
                  className="inline-block mt-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0088CC] to-[#00A3FF] hover:opacity-95 text-white font-black text-xs shadow-lg shadow-[#0088CC]/30"
                >
                  Post Seeker Profile / መረጃዬን ልለጥፍ
                </a>
              </div>
            ) : (
              filteredSeekers.map((seeker) => (
                <div
                  key={seeker.id}
                  className="luxury-card rounded-3xl p-4 bg-gradient-to-br from-[#121929]/95 via-[#0F1624]/95 to-[#0A101C]/95 border border-[#0088CC]/25 shadow-xl space-y-3 hover:border-[#0088CC]/50 transition-all"
                >
                  {/* Seeker Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0088CC] to-[#006699] text-white font-black text-xs flex items-center justify-center shadow-md shadow-[#0088CC]/30 tracking-tight">
                        RM
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-sm text-white">
                            {seeker.display_name || seeker.first_name}
                          </h3>
                          {seeker.fayda_status === 'verified' && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-[9px] font-black text-emerald-400 flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3 text-emerald-400" />
                              Fayda ID Verified
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {seeker.my_gender} • Seeking {seeker.preferred_gender} Roommate
                        </p>
                      </div>
                    </div>

                    <span className="text-sm font-black text-emerald-400">
                      ETB {seeker.budget_max.toLocaleString()}
                      <span className="text-[10px] font-normal text-slate-400">/mo</span>
                    </span>
                  </div>

                  {/* Sub-cities & Lifestyle Bio */}
                  <div className="space-y-2 pt-1 border-t border-white/[0.06]">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-slate-400 font-bold">Preferred Sub-Cities:</span>
                      {seeker.preferred_subcity.map((sub) => (
                        <span
                          key={sub}
                          className="px-2 py-0.5 rounded-md bg-white/[0.06] text-[10px] font-semibold text-slate-300 border border-white/10"
                        >
                          {sub}
                        </span>
                      ))}
                    </div>

                    {seeker.lifestyle_bio && (
                      <p className="text-xs text-slate-300 italic line-clamp-3 bg-white/[0.02] p-2.5 rounded-xl border border-white/[0.04]">
                        &quot;{seeker.lifestyle_bio}&quot;
                      </p>
                    )}
                  </div>

                  {/* Connect Request Button (Double-Blind Mutual Consent) */}
                  <a
                    href={`${cleanBotUrl}?start=req_${seeker.display_code || seeker.id}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => openBotUrl(e, `${cleanBotUrl}?start=req_${seeker.display_code || seeker.id}`)}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 transition-all active:scale-95 group"
                  >
                    <Unlock className="w-4 h-4 stroke-[2.5] animate-icon-shake" />
                    <span>Connect / ተገናኝ ({seeker.unlock_fee || 100} ETB · 3-Month Pass)</span>
                  </a>
                </div>
              ))
            )}
          </div>
        ) : (
          /* ================================================================= */
          /* SECONDARY TAB: SPACES FOR RENT (HOMEOWNERS)                       */
          /* ================================================================= */
          isLoading ? (
            <div className="grid grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((idx) => (
                <div key={idx} className="luxury-card rounded-3xl overflow-hidden animate-pulse">
                  <div className="aspect-[4/3] w-full bg-white/10" />
                  <div className="p-3 space-y-2">
                    <div className="h-3 w-24 bg-white/10 rounded" />
                    <div className="h-2.5 w-32 bg-white/5 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredSpaces.length === 0 ? (
            <div className="py-16 text-center space-y-3 luxury-card rounded-3xl p-6 text-slate-300">
              <Home className="w-10 h-10 text-[#0088CC] mx-auto" />
              <h4 className="font-black text-base text-white">
                {activeTab === 'wishlist' ? 'No Saved Spaces Yet' : 'No Available Spaces Found'}
              </h4>
              <p className="text-xs text-slate-400">
                {activeTab === 'wishlist'
                  ? 'Tap the heart icon on any space listing to save it here.'
                  : 'Check back soon or browse verified roommate seekers.'}
              </p>
              {activeTab === 'wishlist' && (
                <button
                  onClick={() => setActiveTab('home')}
                  className="inline-block mt-2 px-4 py-2 rounded-xl bg-[#0088CC] text-white font-black text-xs"
                >
                  Browse All Listings
                </button>
              )}
            </div>
          ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredSpaces.map((space) => {
              const coverImg =
                space.space_images && space.space_images.length > 0
                  ? space.space_images[0].image_path
                  : 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80';

              const isSaved = savedIds.includes(space.id);

              return (
                <div
                  key={space.id}
                  onClick={() => onSelectSpace(space.id)}
                  className="luxury-card rounded-3xl overflow-hidden border border-[#0088CC]/20 shadow-xl hover:border-[#0088CC]/50 transition-all flex flex-col justify-between group cursor-pointer"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900">
                    <img
                      src={coverImg}
                      alt={space.title}
                      className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080D1A] via-transparent to-transparent opacity-80" />

                    <button
                      onClick={(e) => toggleSave(e, space.id)}
                      className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-slate-950/60 backdrop-blur-md border border-white/10 flex items-center justify-center text-slate-300 hover:text-rose-400 transition-colors"
                    >
                      <Heart className={`w-4 h-4 ${isSaved ? 'fill-rose-500 text-rose-500' : ''}`} />
                    </button>

                    <span className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded-md bg-slate-950/80 backdrop-blur-md text-[10px] font-bold text-[#0088CC] border border-[#0088CC]/30 flex items-center gap-1">
                      <MapPin className="w-2.5 h-2.5 text-[#0088CC]" />
                      {space.neighborhood}
                    </span>
                  </div>

                  <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-xs text-white line-clamp-1 group-hover:text-[#0088CC] transition-colors">
                        {space.title}
                      </h3>
                      <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                        {space.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between">
                      <span className="text-xs font-black text-emerald-400">
                        ETB {Number(space.price_per_month).toLocaleString()}
                        <span className="text-[9px] font-normal text-slate-400">/mo</span>
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (faydaStatus !== 'verified') {
                            onOpenFaydaModal?.();
                            return;
                          }
                          onSelectSpace(space.id);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-[11px] shadow-md shadow-emerald-500/25 transition-all active:scale-95"
                      >
                        Connect / ተገናኝ
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          )
        )}
      </main>

      {/* Bottom Floating Navigation Dock */}
      <nav className="fixed bottom-0 left-0 right-0 z-40">
        <div className="max-w-md sm:max-w-lg mx-auto luxury-dock border-t border-[#0088CC]/20 bg-[#080D1A]/95 backdrop-blur-2xl px-6 py-3 flex items-center justify-around">
        <button
          onClick={() => {
            setActiveTab('home');
            setSelectedSubcityFilter('All');
            setSearchQuery('');
            if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center gap-1 transition-all ${
            activeTab === 'home' ? 'text-[#0088CC] font-bold scale-105' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px]">Explore / አስስ</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('wishlist');
            setActiveMainTab('spaces');
          }}
          className={`flex flex-col items-center gap-1 transition-all relative ${
            activeTab === 'wishlist' ? 'text-[#0088CC] font-bold scale-105' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Heart className="w-5 h-5" />
          <span className="text-[10px]">Saved / የተቀመጡ</span>
          {savedIds.length > 0 && (
            <span className="absolute -top-1 -right-1.5 w-4 h-4 rounded-full bg-[#0088CC] text-white text-[9px] font-black flex items-center justify-center">
              {savedIds.length}
            </span>
          )}
        </button>

        <button
          onClick={onOpenFaydaModal}
          className="flex flex-col items-center gap-1 text-slate-400 hover:text-[#0088CC] transition-all"
        >
          <ShieldCheck className="w-5 h-5 text-[#0088CC]" />
          <span className="text-[10px] text-[#0088CC] font-bold">Fayda / ፋይዳ</span>
        </button>

        <a
          href={`${cleanBotUrl}?start=my_orders`}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => openBotUrl(e, `${cleanBotUrl}?start=my_orders`)}
          className="flex flex-col items-center gap-1 text-slate-400 hover:text-slate-200 transition-all"
        >
          <Unlock className="w-5 h-5" />
          <span className="text-[10px]">My Pass / አባልነት</span>
        </a>
        </div>
      </nav>
    </div>
  );
}
