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
    } else {
      if (!String(q).trim()) return response.status(400).json({ error: 'Search query is required.' })
      url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(`${q}, India`)}&key=${encodeURIComponent(apiKey)}&language=en&region=in`
    }

    const upstream = await fetch(url)
    if (!upstream.ok) return response.status(502).json({ error: 'Location service unavailable.' })
    const data = await upstream.json()
    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      return response.status(502).json({ error: data.error_message || 'Location lookup failed.' })
    }

    if (type === 'reverse') {
      const place = data.results?.[0]
      return response.status(200).json(place ? normalizeGooglePlace(place) : null)
    }

    return response.status(200).json((data.results || []).slice(0, 12).map(normalizeGooglePlace).filter(item => item.lat && item.lng))
  } catch (error) {
    console.error('Location API error:', error)
    return response.status(500).json({ error: 'Location lookup failed.' })
  }
}
