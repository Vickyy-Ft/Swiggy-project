function normalizeGooglePlace(place) {
  const parts = place.address_components || []
  const get = (types) => parts.find(part => types.some(type => part.types.includes(type)))?.long_name || ''
  const isNamedPlace = Array.isArray(place.types) && place.types.some(type =>
    ['university', 'school', 'college', 'establishment', 'point_of_interest', 'premise', 'subpremise', 'campus'].includes(type)
  )
  const area = get(['sublocality_level_1', 'neighborhood', 'sublocality'])
  const city = get(['locality', 'administrative_area_level_2'])
  const state = get(['administrative_area_level_1'])
  const country = get(['country']) || 'India'
  const main = (isNamedPlace && place.name)
    ? place.name
    : (place.name || area || city || get(['administrative_area_level_3']) || 'Selected location')
  const location = place.geometry?.location
  return {
    main,
    detail: [...new Set([
      area && area !== main ? area : '',
      city && city !== main ? city : '',
      state,
      country,
    ].filter(Boolean))].join(', '),
    lat: location?.lat,
    lng: location?.lng,
  }
}

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    return response.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = (process.env.LOCATION_API_KEY || '').trim()

  try {
    const { type = 'search', q = '', lat, lng } = request.query || {}
    let url

    if (type === 'reverse') {
      const hasLat = lat !== undefined && lat !== null && String(lat).trim() !== ''
      const hasLng = lng !== undefined && lng !== null && String(lng).trim() !== ''
      const parsedLat = hasLat ? Number(lat) : NaN
      const parsedLng = hasLng ? Number(lng) : NaN
      if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng) || Math.abs(parsedLat) > 90 || Math.abs(parsedLng) > 180) {
        return response.status(400).json({ error: 'Valid latitude and longitude are required.' })
      }
      if (apiKey) {
        url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(parsedLat)},${encodeURIComponent(parsedLng)}&key=${encodeURIComponent(apiKey)}&language=en&region=in`
        try {
          const upstream = await fetch(url)
          const data = await upstream.json()
          if (upstream.ok && (data.status === 'OK' || data.status === 'ZERO_RESULTS')) {
            const place = data.results?.[0]
            if (place) return response.status(200).json(normalizeGooglePlace(place))
          }
        } catch {}
      }

      const osmUrl = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${encodeURIComponent(parsedLat)}&lon=${encodeURIComponent(parsedLng)}&accept-language=en`
      const osm = await fetch(osmUrl, { headers: { 'User-Agent': 'SwiggyBudgetBuddy/1.0' } })
      if (!osm.ok) return response.status(502).json({ error: 'Location reverse lookup failed.' })
      const place = await osm.json()
      const address = place?.address || {}
      const resolvedLat = Number(place?.lat)
      const resolvedLng = Number(place?.lon)
      const main = address.neighbourhood || address.suburb || address.city || address.town || address.village || place?.name || 'Selected location'
      return response.status(200).json({
        main,
        detail: [...new Set([address.city && address.city !== main ? address.city : '', address.state || '', address.country || 'India'].filter(Boolean))].join(', '),
        lat: Number.isFinite(resolvedLat) ? resolvedLat : parsedLat,
        lng: Number.isFinite(resolvedLng) ? resolvedLng : parsedLng,
      })
    }

    if (!String(q).trim()) return response.status(400).json({ error: 'Search query is required.' })
    const queryLower = String(q).trim().toLowerCase()
    const scorePlace = (item) => {
      const m = String(item.main || '').toLowerCase()
      const d = String(item.detail || '').toLowerCase()
      if (m === queryLower) return 100
      if (m.startsWith(queryLower)) return 80
      if (m.includes(queryLower)) return 60
      if (d.includes(queryLower)) return 30
      return 10
    }
    response.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600')

    if (apiKey) {
      url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(`${q}, India`)}&key=${encodeURIComponent(apiKey)}&language=en&region=in`
      try {
        const upstream = await fetch(url)
        const data = await upstream.json()
        if (upstream.ok && data.status === 'OK') {
          const places = (data.results || [])
            .slice(0, 12)
            .map(normalizeGooglePlace)
            .filter(item => item.lat && item.lng)
            .sort((a, b) => scorePlace(b) - scorePlace(a))
          if (places.length) return response.status(200).json(places)
        }
      } catch {}
    }

    const osmUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&namedetails=1&countrycodes=in&limit=15&q=${encodeURIComponent(`${q}, India`)}&accept-language=en`
    const osm = await fetch(osmUrl, { headers: { 'User-Agent': 'SwiggyBudgetBuddy/1.0' } })
    if (!osm.ok) return response.status(502).json({ error: 'Location search failed.' })
    const places = await osm.json()
    if (!Array.isArray(places)) return response.status(200).json([])
    return response.status(200).json(places.map(place => {
      const address = place.address || {}
      const named = address.university || address.college || address.school || address.amenity || address.building || place.name || ''
      const area = address.neighbourhood || address.suburb || ''
      const city = address.city || address.town || address.village || ''
      const main = (named && named.toLowerCase().includes(queryLower))
        ? named
        : (named || area || city || place.display_name?.split(',')[0] || 'Selected location')
      return {
        main,
        detail: [...new Set([
          area && area !== main ? area : '',
          city && city !== main ? city : '',
          address.state || '',
          address.country || 'India',
        ].filter(Boolean))].join(', '),
        lat: Number(place.lat),
        lng: Number(place.lon),
      }
    })
      .filter(item => Number.isFinite(item.lat) && Number.isFinite(item.lng))
      .sort((a, b) => scorePlace(b) - scorePlace(a))
      .slice(0, 12))
  } catch (error) {
    console.error('Location API error:', error)
    return response.status(500).json({ error: 'Location lookup failed.' })
  }
}
