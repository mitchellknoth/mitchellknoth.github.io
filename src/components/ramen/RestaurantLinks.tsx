import type { RamenVisit } from '../../data/ramen';

export function RestaurantLinks({ visit }: { visit: RamenVisit }) {
  if (!visit.website && !visit.address) return null;
  const query = new URLSearchParams({ api: '1', query: [visit.place, visit.address].filter(Boolean).join(', ') });
  if (visit.googlePlaceId) query.set('query_place_id', visit.googlePlaceId);
  return (
    <div className="restaurant-links">
      {visit.address && <a href={'https://www.google.com/maps/search/?' + query}>Google Maps</a>}
      {visit.website && <a href={visit.website}>Restaurant website</a>}
    </div>
  );
}
