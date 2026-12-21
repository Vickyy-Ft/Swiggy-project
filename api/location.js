function normalizeGooglePlace(place) {
  const parts = place.address_components || []
  const get = (types) => parts.find(part => types.some(type => part.types.includes(type)))?.long_name || ''
  const main = get(['sublocality_level_1', 'locality', 'administrative_area_level_3', 'sublocality'])
    || place.name
    || 'Selected location'
  const city = get(['locality', 'administrative_area_level_2'])
  const state = get(['administrative_area_level_1'])
  const country = get(['country']) || 'India'
  const location = place.geometry?.location
  return {
    main,
    detail: [...new Set([city && city !== main ? city : '', state, country].filter(Boolean))].join(', '),
    lat: location?.lat,
    lng: location?.lng,
  }
}

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    return response.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = process.env.LOCATION_API_KEY
  if (!apiKey) {
    return response.status(503).json({ error: 'Location API is not configured.' })
  }

  try {
    const { type = 'search', q = '', lat, lng } = request.query
    let url

    if (type === 'reverse') {
      if (!lat || !lng) return response.status(400).json({ error: 'Latitude and longitude are required.' })
      url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(lat)},${encodeURIComponent(lng)}&key=${encodeURIComponent(apiKey)}&language=en&region=in`
      try {
        const upstream = await fetch(url)
        const data = await upstream.json()
        if (upstream.ok && (data.status === 'OK' || data.status === 'ZERO_RESULTS')) {
          const place = data.results?.[0]
          if (place) return response.status(200).json(normalizeGooglePlace(place))
        }
      } catch {}

      const osmUrl = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&accept-language=en`
      const osm = await fetch(osmUrl, { headers: { 'User-Agent': 'SwiggyBudgetBuddy/1.0' } })
      const place = await osm.json()
      const address = place.address || {}
      const main = address.neighbourhood || address.suburb || address.city || address.town || address.village || place.name || 'Selected location'
      return response.status(200).json({
        main,
        detail: [...new Set([address.city && address.city !== main ? address.city : '', address.state || '', address.country || 'India'].filter(Boolean))].join(', '),
        lat: Number(place.lat),
        lng: Number(place.lon),
      })
    }

    if (!String(q).trim()) return response.status(400).json({ error: 'Search query is required.' })
    url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(`${q}, India`)}&key=${encodeURIComponent(apiKey)}&language=en&region=in`
    try {
      const upstream = await fetch(url)
      const data = await upstream.json()
      if (upstream.ok && data.status === 'OK') {
        const places = (data.results || []).slice(0, 12).map(normalizeGooglePlace).filter(item => item.lat && item.lng)
        if (places.length) return response.status(200).json(places)
      }
    } catch {}

    const osmUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&limit=12&q=${encodeURIComponent(`${q}, India`)}&accept-language=en`
    const osm = await fetch(osmUrl, { headers: { 'User-Agent': 'SwiggyBudgetBuddy/1.0' } })
    const places = await osm.json()
    return response.status(200).json(places.map(place => {
      const address = place.address || {}
      const main = address.neighbourhood || address.suburb || address.city || address.town || address.village || place.name || place.display_name?.split(',')[0] || 'Selected location'
      return {
        main,
        detail: [...new Set([address.city && address.city !== main ? address.city : '', address.state || '', address.country || 'India'].filter(Boolean))].join(', '),
        lat: Number(place.lat),
        lng: Number(place.lon),
      }
    }))
  } catch (error) {
    console.error('Location API error:', error)
    return response.status(500).json({ error: 'Location lookup failed.' })
  }
}
