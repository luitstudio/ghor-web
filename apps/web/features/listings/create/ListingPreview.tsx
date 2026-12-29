'use client';

import dynamic from 'next/dynamic';
import { BadgeCheck, GraduationCap, IndianRupee, MessageCircle, Phone } from 'lucide-react';
import type { Listing } from '../api';
import { useGeocodePreview } from '../hooks';
import { kindDescription, pgFacts, pgSummary } from '../propertyTypes';
import { AboutText, AmenityList, DetailSection, ListingHeadline, PgDetailsList, PriceHeading, formatAvailable } from '../components/ListingDetailView';
import { PhotoGallery } from '../components/PhotoGallery';
import { Avatar, formatRent } from '@/components/ui';

const LocationMap = dynamic(() => import('../components/LocationMap'), { ssr: false, loading: () => <div className="skeleton h-full w-full rounded-none" /> });

/**
 * The listing as its page (app/(product)/listing/[id]) will show it: same components, same
 * order, same omissions. Keep the two in step. Contact buttons are pictures of buttons.
 */
export function ListingPreview({ listing }: { listing: Listing }) {
  const { data: point } = useGeocodePreview(listing.locality);
  const available = formatAvailable(listing.availableFrom)?.replace(/^From /, 'Available from ') ?? null;
  const amenities = Object.keys(listing.amenities).filter((a) => listing.amenities[a] && !(listing.pgBathroom && a === 'attached_bath'));
  const owner = listing.owner.fullName ?? 'You';

  return (
    <div>
      <div className="flex flex-col">
        <h2 className="order-2 pt-6 text-[26px] font-semibold leading-[1.2] tracking-[-0.015em] text-app-ink sm:order-1 sm:pb-6 sm:pt-0">{listing.title}</h2>
        <div className="order-1 sm:order-2">
          <PhotoGallery images={listing.images} title={listing.title} />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-x-16 sm:mt-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <ListingHeadline showTitle={false} title={listing.title} propertyType={listing.propertyType} locality={listing.locality} city={listing.city} />
          <p className="mt-1 text-base text-app-ink">
            {[kindDescription(listing.propertyType), ...pgSummary(listing), available, listing.deposit != null ? `Deposit ${formatRent(listing.deposit)}` : null].filter(Boolean).join(' · ')}
          </p>

          <div className="mt-8 flex items-center gap-4 border-t border-app-border-soft py-6">
            <Avatar name={listing.owner.fullName} size="md" />
            <div>
              <p className="font-semibold text-app-ink">Listed by {owner}</p>
              <p className="mt-0.5 text-sm text-app-muted">{listing.owner.phoneVerified ? 'Phone verified' : 'Property owner'}</p>
            </div>
          </div>

          <ul className="space-y-6 border-t border-app-border-soft py-8">
            <li className="flex gap-5">
              <IndianRupee size={24} strokeWidth={1.5} className="mt-0.5 shrink-0 text-app-ink" aria-hidden />
              <div>
                <p className="font-semibold text-app-ink">No brokerage, no viewing fee</p>
                <p className="text-sm text-app-muted">You deal directly with the owner. GHOR never charges renters.</p>
              </div>
            </li>
            {listing.owner.phoneVerified && (
              <li className="flex gap-5">
                <BadgeCheck size={24} strokeWidth={1.5} className="mt-0.5 shrink-0 text-app-ink" aria-hidden />
                <div>
                  <p className="font-semibold text-app-ink">Owner’s phone is verified</p>
                  <p className="text-sm text-app-muted">{owner.split(' ')[0]} signed in with a one-time code sent to their number.</p>
                </div>
              </li>
            )}
          </ul>

          {listing.description && (
            <DetailSection title="About this place">
              <AboutText text={listing.description} />
            </DetailSection>
          )}
          {pgFacts(listing).length > 0 && (
            <DetailSection title="About the PG">
              <PgDetailsList listing={listing} />
            </DetailSection>
          )}
          {amenities.length > 0 && (
            <DetailSection title="What this place offers">
              <AmenityList amenities={amenities} />
            </DetailSection>
          )}
          {listing.institutions.length > 0 && (
            <DetailSection title="Nearby">
              <ul className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
                {listing.institutions.map((tag) => (
                  <li key={tag.institution.id} className="flex items-center gap-4 text-base text-app-ink">
                    <GraduationCap size={24} strokeWidth={1.5} className="shrink-0" aria-hidden /> {tag.institution.name}
                  </li>
                ))}
              </ul>
            </DetailSection>
          )}
          {point && (
            <DetailSection title="Where you’ll be">
              <p className="-mt-2 mb-5 text-base text-app-ink">
                {listing.locality}, {listing.city}
                <span className="block text-sm text-app-muted">Approximate area. The owner shares the exact address when you arrange a visit.</span>
              </p>
              <div className="relative isolate h-72 overflow-hidden rounded-xl sm:h-[360px]">
                <LocationMap key={`${point.latitude},${point.longitude}`} lat={point.latitude} lng={point.longitude} />
              </div>
            </DetailSection>
          )}
        </div>

        <aside aria-label="Rent and contact, as renters see it" className="max-lg:border-t max-lg:border-app-border-soft max-lg:py-8">
          <div className="rounded-xl border border-app-border p-6 shadow-panel lg:sticky lg:top-28">
            <PriceHeading rent={listing.rent} deposit={listing.deposit} propertyType={listing.propertyType} />
            <dl className="mt-6 grid grid-cols-2 overflow-hidden rounded-lg border border-[#B0B0B0] text-app-ink">
              <div className="px-3 py-2.5">
                <dt className="text-[10px] font-bold uppercase tracking-wider">Type</dt>
                <dd className="text-sm">{kindDescription(listing.propertyType)}</dd>
              </div>
              <div className="border-l border-[#B0B0B0] px-3 py-2.5">
                <dt className="text-[10px] font-bold uppercase tracking-wider">Move-in</dt>
                <dd className="text-sm">{available?.replace(/^Available from /, '') ?? 'Ask the owner'}</dd>
              </div>
            </dl>
            <div aria-hidden className="mt-4 space-y-3 opacity-60">
              <div className="flex h-12 items-center justify-center gap-2 rounded-lg bg-app-accent font-semibold text-white">
                <MessageCircle size={18} /> Chat with owner
              </div>
              <div className="flex h-12 items-center justify-center gap-2 rounded-lg border border-app-ink font-semibold text-app-ink">
                <Phone size={17} /> Call owner
              </div>
            </div>
            <p className="mt-4 text-center text-sm text-app-muted">Renters contact you from here</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
