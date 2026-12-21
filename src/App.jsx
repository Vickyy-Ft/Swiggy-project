import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BadgePercent, ChevronDown, CircleUserRound, Heart, Home,
  MapPin, Search, ShoppingBag, ShieldCheck, Star, User, Utensils,
  X, Plus, Minus, ArrowLeft, SlidersHorizontal, Clock3, Navigation
} from 'lucide-react'
import BuddyMarkdown from './BuddyMarkdown.jsx'
import { H2CBanner, H2CPage, H2CParentPage, H2CProfilePanel, LunchboxIcon } from './H2C.jsx'
import {
  H2C_STORAGE_KEYS, advanceH2CBookings, applyH2CBudgetEntry, applyParentActionToBooking,
  isActiveBooking, loadH2CBookings, loadH2CProfile, normalizeH2CProfile, summarizeH2CForAssistant,
} from './h2cLogic.js'
import './App.css'

const categories = [
  { name: 'Biryani', image: 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=300&q=80' },
  { name: 'Pizza', image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=300&q=80' },
  { name: 'Burger', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=300&q=80' },
  { name: 'Chinese', image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=300&q=80' },
  { name: 'South Indian', image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=300&q=80' },
  { name: 'North Indian', image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=300&q=80' },
  { name: 'Cake', image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=300&q=80' },
  { name: 'Coffee', image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=300&q=80' },
  { name: 'Rolls', image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=300&q=80' },
  { name: 'Desserts', image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=300&q=80' },
  { name: 'Healthy', image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=300&q=80' },
  { name: 'Shakes', image: '/shakes.jpg' },
]

const homeOffers = [
  { label: '60% OFF', detail: 'Up to ₹120', code: 'SWIGGY60', tone: 'orange' },
  { label: 'Flat ₹125 OFF', detail: 'On big orders', code: 'FLAT125', tone: 'purple' },
  { label: 'Free Delivery', detail: 'On selected restaurants', code: 'FREEDEL', tone: 'green' },
  { label: 'Buy 1 Get 1', detail: 'Best meals nearby', code: 'BOGO', tone: 'red' },
  { label: '40% OFF', detail: 'Up to ₹80', code: 'SWIGGY40', tone: 'blue' },
  { label: '₹75 OFF', detail: 'On ₹299+', code: 'WELCOME75', tone: 'gold' },
]

const locationOptions = [
  { main: 'Koramangala', detail: 'Bengaluru, Karnataka', lat: 12.9352, lng: 77.6245 },
  { main: 'Indiranagar', detail: 'Bengaluru, Karnataka', lat: 12.9719, lng: 77.6412 },
  { main: 'HSR Layout', detail: 'Bengaluru, Karnataka', lat: 12.9121, lng: 77.6446 },
  { main: 'Whitefield', detail: 'Bengaluru, Karnataka', lat: 12.9698, lng: 77.7499 },
  { main: 'Electronic City', detail: 'Bengaluru, Karnataka', lat: 12.8399, lng: 77.6770 },
  { main: 'Marathahalli', detail: 'Bengaluru, Karnataka', lat: 12.9591, lng: 77.6974 },
  { main: 'Jayanagar', detail: 'Bengaluru, Karnataka', lat: 12.9250, lng: 77.5820 },
  { main: 'BTM Layout', detail: 'Bengaluru, Karnataka', lat: 12.9166, lng: 77.6101 },
  { main: 'Delhi', detail: 'Delhi', lat: 28.6139, lng: 77.2090 },
  { main: 'Connaught Place', detail: 'New Delhi, Delhi', lat: 28.6315, lng: 77.2167 },
  { main: 'Dwarka', detail: 'New Delhi, Delhi', lat: 28.5921, lng: 77.0460 },
  { main: 'Saket', detail: 'New Delhi, Delhi', lat: 28.5245, lng: 77.2066 },
  { main: 'Noida', detail: 'Noida, Uttar Pradesh', lat: 28.5355, lng: 77.3910 },
  { main: 'Greater Noida', detail: 'Greater Noida, Uttar Pradesh', lat: 28.4744, lng: 77.5040 },
  { main: 'Ghaziabad', detail: 'Ghaziabad, Uttar Pradesh', lat: 28.6692, lng: 77.4538 },
  { main: 'Lucknow', detail: 'Lucknow, Uttar Pradesh', lat: 26.8467, lng: 80.9462 },
  { main: 'Kanpur', detail: 'Kanpur, Uttar Pradesh', lat: 26.4499, lng: 80.3319 },
  { main: 'Varanasi', detail: 'Varanasi, Uttar Pradesh', lat: 25.3176, lng: 82.9739 },
  { main: 'Agra', detail: 'Agra, Uttar Pradesh', lat: 27.1767, lng: 78.0081 },
  { main: 'Prayagraj', detail: 'Prayagraj, Uttar Pradesh', lat: 25.4358, lng: 81.8463 },
  { main: 'Gurugram', detail: 'Gurugram, Haryana', lat: 28.4595, lng: 77.0266 },
  { main: 'Faridabad', detail: 'Faridabad, Haryana', lat: 28.4089, lng: 77.3178 },
  { main: 'Chandigarh', detail: 'Chandigarh', lat: 30.7333, lng: 76.7794 },
  { main: 'Mohali', detail: 'Mohali, Punjab', lat: 30.7046, lng: 76.7179 },
  { main: 'Ludhiana', detail: 'Ludhiana, Punjab', lat: 30.9009, lng: 75.8573 },
  { main: 'Amritsar', detail: 'Amritsar, Punjab', lat: 31.6340, lng: 74.8723 },
  { main: 'Jaipur', detail: 'Jaipur, Rajasthan', lat: 26.9124, lng: 75.7873 },
  { main: 'Jodhpur', detail: 'Jodhpur, Rajasthan', lat: 26.2389, lng: 73.0243 },
  { main: 'Udaipur', detail: 'Udaipur, Rajasthan', lat: 24.5854, lng: 73.7125 },
  { main: 'Kota', detail: 'Kota, Rajasthan', lat: 25.2138, lng: 75.8648 },
  { main: 'Ahmedabad', detail: 'Ahmedabad, Gujarat', lat: 23.0225, lng: 72.5714 },
  { main: 'Surat', detail: 'Surat, Gujarat', lat: 21.1702, lng: 72.8311 },
  { main: 'Vadodara', detail: 'Vadodara, Gujarat', lat: 22.3072, lng: 73.1812 },
  { main: 'Rajkot', detail: 'Rajkot, Gujarat', lat: 22.3039, lng: 70.8022 },
  { main: 'Mumbai', detail: 'Mumbai, Maharashtra', lat: 19.0760, lng: 72.8777 },
  { main: 'Bandra', detail: 'Mumbai, Maharashtra', lat: 19.0596, lng: 72.8295 },
  { main: 'Andheri', detail: 'Mumbai, Maharashtra', lat: 19.1136, lng: 72.8697 },
  { main: 'Thane', detail: 'Thane, Maharashtra', lat: 19.2183, lng: 72.9781 },
  { main: 'Navi Mumbai', detail: 'Navi Mumbai, Maharashtra', lat: 19.0330, lng: 73.0297 },
  { main: 'Pune', detail: 'Pune, Maharashtra', lat: 18.5204, lng: 73.8567 },
  { main: 'Nagpur', detail: 'Nagpur, Maharashtra', lat: 21.1458, lng: 79.0882 },
  { main: 'Nashik', detail: 'Nashik, Maharashtra', lat: 19.9975, lng: 73.7898 },
  { main: 'Aurangabad', detail: 'Aurangabad, Maharashtra', lat: 19.8762, lng: 75.3433 },
  { main: 'Goa', detail: 'Panaji, Goa', lat: 15.4909, lng: 73.8278 },
  { main: 'Panaji', detail: 'North Goa, Goa', lat: 15.4909, lng: 73.8278 },
  { main: 'Margao', detail: 'South Goa, Goa', lat: 15.2832, lng: 73.9862 },
  { main: 'Hyderabad', detail: 'Hyderabad, Telangana', lat: 17.3850, lng: 78.4867 },
  { main: 'Secunderabad', detail: 'Secunderabad, Telangana', lat: 17.4399, lng: 78.4983 },
  { main: 'Gachibowli', detail: 'Hyderabad, Telangana', lat: 17.4435, lng: 78.3772 },
  { main: 'Hitech City', detail: 'Hyderabad, Telangana', lat: 17.4483, lng: 78.3915 },
  { main: 'Warangal', detail: 'Warangal, Telangana', lat: 17.9784, lng: 79.5941 },
  { main: 'Chennai', detail: 'Chennai, Tamil Nadu', lat: 13.0827, lng: 80.2707 },
  { main: 'Anna Nagar', detail: 'Chennai, Tamil Nadu', lat: 13.0850, lng: 80.2101 },
  { main: 'T. Nagar', detail: 'Chennai, Tamil Nadu', lat: 13.0418, lng: 80.2341 },
  { main: 'Velachery', detail: 'Chennai, Tamil Nadu', lat: 12.9815, lng: 80.2180 },
  { main: 'Coimbatore', detail: 'Coimbatore, Tamil Nadu', lat: 11.0168, lng: 76.9558 },
  { main: 'Pollachi', detail: 'Pollachi, Coimbatore, Tamil Nadu', lat: 10.6589, lng: 77.0082 },
  { main: 'Madurai', detail: 'Madurai, Tamil Nadu', lat: 9.9252, lng: 78.1198 },
  { main: 'Salem', detail: 'Salem, Tamil Nadu', lat: 11.6643, lng: 78.1460 },
  { main: 'Tiruchirappalli', detail: 'Tiruchirappalli, Tamil Nadu', lat: 10.7905, lng: 78.7047 },
  { main: 'Kochi', detail: 'Kochi, Kerala', lat: 9.9312, lng: 76.2673 },
  { main: 'Thiruvananthapuram', detail: 'Thiruvananthapuram, Kerala', lat: 8.5241, lng: 76.9366 },
  { main: 'Kozhikode', detail: 'Kozhikode, Kerala', lat: 11.2588, lng: 75.7804 },
  { main: 'Thrissur', detail: 'Thrissur, Kerala', lat: 10.5276, lng: 76.2144 },
  { main: 'Vijayawada', detail: 'Vijayawada, Andhra Pradesh', lat: 16.5062, lng: 80.6480 },
  { main: 'Visakhapatnam', detail: 'Visakhapatnam, Andhra Pradesh', lat: 17.6868, lng: 83.2185 },
  { main: 'Tirupati', detail: 'Tirupati, Andhra Pradesh', lat: 13.6288, lng: 79.4192 },
  { main: 'Mangaluru', detail: 'Mangaluru, Karnataka', lat: 12.9141, lng: 74.8560 },
  { main: 'Mysuru', detail: 'Mysuru, Karnataka', lat: 12.2958, lng: 76.6394 },
  { main: 'Hubballi', detail: 'Hubballi, Karnataka', lat: 15.3647, lng: 75.1240 },
  { main: 'Bhubaneswar', detail: 'Bhubaneswar, Odisha', lat: 20.2961, lng: 85.8245 },
  { main: 'Cuttack', detail: 'Cuttack, Odisha', lat: 20.4625, lng: 85.8828 },
  { main: 'Kolkata', detail: 'Kolkata, West Bengal', lat: 22.5726, lng: 88.3639 },
  { main: 'Salt Lake', detail: 'Kolkata, West Bengal', lat: 22.5867, lng: 88.4171 },
  { main: 'Howrah', detail: 'Howrah, West Bengal', lat: 22.5958, lng: 88.2636 },
  { main: 'Siliguri', detail: 'Siliguri, West Bengal', lat: 26.7271, lng: 88.3953 },
  { main: 'Durgapur', detail: 'Durgapur, West Bengal', lat: 23.5204, lng: 87.3119 },
  { main: 'Patna', detail: 'Patna, Bihar', lat: 25.5941, lng: 85.1376 },
  { main: 'Gaya', detail: 'Gaya, Bihar', lat: 24.7914, lng: 85.0002 },
  { main: 'Ranchi', detail: 'Ranchi, Jharkhand', lat: 23.3441, lng: 85.3096 },
  { main: 'Jamshedpur', detail: 'Jamshedpur, Jharkhand', lat: 22.8046, lng: 86.2029 },
  { main: 'Raipur', detail: 'Raipur, Chhattisgarh', lat: 21.2514, lng: 81.6296 },
  { main: 'Bhopal', detail: 'Bhopal, Madhya Pradesh', lat: 23.2599, lng: 77.4126 },
  { main: 'Indore', detail: 'Indore, Madhya Pradesh', lat: 22.7196, lng: 75.8577 },
  { main: 'Gwalior', detail: 'Gwalior, Madhya Pradesh', lat: 26.2183, lng: 78.1828 },
  { main: 'Jabalpur', detail: 'Jabalpur, Madhya Pradesh', lat: 23.1815, lng: 79.9864 },
  { main: 'Dehradun', detail: 'Dehradun, Uttarakhand', lat: 30.3165, lng: 78.0322 },
  { main: 'Haridwar', detail: 'Haridwar, Uttarakhand', lat: 29.9457, lng: 78.1642 },
  { main: 'Shimla', detail: 'Shimla, Himachal Pradesh', lat: 31.1048, lng: 77.1734 },
  { main: 'Srinagar', detail: 'Srinagar, Jammu and Kashmir', lat: 34.0837, lng: 74.7973 },
  { main: 'Jammu', detail: 'Jammu, Jammu and Kashmir', lat: 32.7266, lng: 74.8570 },
  { main: 'Guwahati', detail: 'Guwahati, Assam', lat: 26.1445, lng: 91.7362 },
  { main: 'Imphal', detail: 'Imphal, Manipur', lat: 24.8170, lng: 93.9368 },
  { main: 'Shillong', detail: 'Shillong, Meghalaya', lat: 25.5788, lng: 91.8933 },
  { main: 'Agartala', detail: 'Agartala, Tripura', lat: 23.8315, lng: 91.2868 },
  { main: 'Aizawl', detail: 'Aizawl, Mizoram', lat: 23.7271, lng: 92.7176 },
  { main: 'Gangtok', detail: 'Gangtok, Sikkim', lat: 27.3389, lng: 88.6065 },
  { main: 'Port Blair', detail: 'Port Blair, Andaman and Nicobar Islands', lat: 11.6234, lng: 92.7265 },
]

const localRestaurantNames = [
  'The Biryani House', 'Pizza Paradise', 'Burger Junction', 'Dosa Adda', 'Wok & Roll',
  'The Punjabi Kitchen', 'Urban Bowl', 'Biryani by Kilo', 'Burger Factory', 'Wrap Shack',
  'Cafe Coffee House', 'Sweet Truth', 'Faasos', 'The Asian Kitchen', 'Tandoori Nights',
  'Fresh Menu', 'Mealful Rolls', 'KFC', 'Domino’s Pizza', 'A2B',
  'Behrouz Biryani', 'Nando’s', 'WOW! Momo', 'Subway', 'La Pino’z Pizza',
  'Keventers', 'Chinese Wok', 'Bakingo', 'Zaitoon', 'Third Wave Coffee',
  'Chai Point', 'Krispy Kreme'
]

const localCuisines = [
  'Biryani, North Indian', 'Pizzas, Italian', 'Burgers, American', 'South Indian, Dosa',
  'Chinese, Asian', 'North Indian, Punjabi', 'Healthy Food, Bowls', 'Biryani, Mughlai',
  'Burgers, Fast Food', 'Wraps, Rolls', 'Cafe, Beverages', 'Desserts, Bakery',
  'Rolls, Fast Food', 'Asian, Thai', 'Tandoori, Kebabs', 'Healthy Food, Salads',
]

const foodImages = [
  'https://images.unsplash.com/photo-1563379926898-05f4575a45d8',
  'https://images.unsplash.com/photo-1574071318508-1cdbab80d002',
  'https://images.unsplash.com/photo-1568901346375-23c9450c58cd',
  'https://images.unsplash.com/photo-1589301760014-d929f3979dbc',
  'https://images.unsplash.com/photo-1585032226651-759b368d7246',
  'https://images.unsplash.com/photo-1585937421612-70a008356fbe',
  'https://images.unsplash.com/photo-1547592180-85f173990554',
  'https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba',
]

function createLocalRestaurants(locationName) {
  return localRestaurantNames.map((name, index) => {
    const rating = (3.9 + ((index * 7 + locationName.length) % 8) / 10).toFixed(1)
    const timeLow = 20 + (index % 5) * 5
    const categoryMap = [
      'Biryani', 'Pizza', 'Burger', 'South Indian', 'Chinese', 'North Indian', 'Healthy',
      'Biryani', 'Burger', 'Rolls', 'Coffee', 'Desserts', 'Rolls', 'Chinese', 'North Indian',
      'Healthy', 'North Indian', 'Pizza', 'Burger', 'South Indian', 'Biryani', 'North Indian',
      'Chinese', 'North Indian', 'Pizza', 'Shakes', 'Chinese', 'Cake', 'North Indian', 'Coffee',
      'Coffee', 'Desserts'
    ]
    return {
      id: 1000 + locationName.length * 100 + index,
      name: index < 8 ? name : `${name} · ${locationName}`,
      cuisine: localCuisines[index % localCuisines.length],
      category: categoryMap[index % categoryMap.length],
      rating,
      time: `${timeLow}–${timeLow + 10} mins`,
      price: `₹${100 + (index % 7) * 20} for one`,
      image: `${foodImages[index % foodImages.length]}?auto=format&fit=crop&w=700&q=85`,
      offer: index % 4 === 0 ? '60% OFF up to ₹120' : index % 3 === 0 ? 'Flat ₹125 OFF' : 'Free delivery',
      veg: index % 4 === 0,
      location: locationName,
    }
  })
}

const baseMenuItems = [
  { id: 101, category: 'Biryani', name: 'Classic Chicken Biryani', desc: 'Fragrant basmati rice with tender chicken and signature spices', price: 299, image: 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=300&q=80', veg: false, popular: true },
  { id: 102, category: 'North Indian', name: 'Paneer Butter Masala', desc: 'Soft paneer cubes in rich tomato and cashew gravy', price: 249, image: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=300&q=80', veg: true, popular: true },
  { id: 103, category: 'South Indian', name: 'Masala Dosa', desc: 'Crispy dosa stuffed with spiced potato, served with chutney', price: 159, image: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=300&q=80', veg: true, popular: true },
  { id: 104, category: 'Pizza', name: 'Farmhouse Pizza', desc: 'Paneer, onion, capsicum, tomato and olives', price: 349, image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=300&q=80', veg: true, popular: true },
  { id: 105, category: 'Pizza', name: 'Pepperoni Pizza', desc: 'Loaded with pepperoni, mozzarella and herbs', price: 399, image: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=300&q=80', veg: false },
  { id: 106, category: 'Burger', name: 'Classic Veg Burger', desc: 'Crispy vegetable patty with fresh vegetables', price: 199, image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=300&q=80', veg: true, popular: true },
  { id: 107, category: 'Burger', name: 'Chicken Smash Burger', desc: 'Juicy chicken patty with cheese and barbecue sauce', price: 299, image: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=300&q=80', veg: false },
  { id: 108, category: 'Chinese', name: 'Schezwan Noodles', desc: 'Hakka noodles tossed in spicy schezwan sauce', price: 229, image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=300&q=80', veg: true },
  { id: 109, category: 'Chinese', name: 'Chicken Fried Rice', desc: 'Wok-tossed rice with chicken and vegetables', price: 279, image: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=300&q=80', veg: false, popular: true },
  { id: 110, category: 'South Indian', name: 'Idli Sambar', desc: 'Steamed idlis served with sambar and chutney', price: 129, image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=300&q=80', veg: true },
  { id: 111, category: 'South Indian', name: 'Vada Sambar', desc: 'Crispy medu vada with sambar and coconut chutney', price: 149, image: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=300&q=80', veg: true },
  { id: 112, category: 'North Indian', name: 'Dal Makhani', desc: 'Slow-cooked black lentils finished with butter', price: 219, image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=300&q=80', veg: true },
  { id: 113, category: 'North Indian', name: 'Butter Chicken', desc: 'Tender chicken in creamy tomato gravy', price: 329, image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=300&q=80', veg: false, popular: true },
  { id: 114, category: 'Rolls', name: 'Paneer Kathi Roll', desc: 'Spiced paneer, onion and sauce in a soft wrap', price: 189, image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=300&q=80', veg: true },
  { id: 115, category: 'Rolls', name: 'Chicken Kathi Roll', desc: 'Tender chicken with peppers and mint chutney', price: 229, image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=300&q=80', veg: false },
  { id: 116, category: 'Healthy', name: 'Grilled Paneer Bowl', desc: 'Grilled paneer, grains and fresh vegetables', price: 269, image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=300&q=80', veg: true, popular: true },
  { id: 117, category: 'Healthy', name: 'Protein Salad Bowl', desc: 'Beans, vegetables, greens and citrus dressing', price: 239, image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=300&q=80', veg: true },
  { id: 118, category: 'Desserts', name: 'Chocolate Brownie', desc: 'Warm chocolate brownie with chocolate sauce', price: 179, image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=300&q=80', veg: true, popular: true },
  { id: 119, category: 'Desserts', name: 'Gulab Jamun', desc: 'Traditional soft dumplings in cardamom syrup', price: 129, image: 'https://images.unsplash.com/photo-1666190094763-3b0b1f28cf3d?auto=format&fit=crop&w=300&q=80', veg: true },
  { id: 120, category: 'Cake', name: 'Red Velvet Pastry', desc: 'Creamy red velvet sponge pastry', price: 149, image: 'https://images.unsplash.com/photo-1586788680434-30d324b2d46f?auto=format&fit=crop&w=300&q=80', veg: true },
  { id: 121, category: 'Cake', name: 'Chocolate Truffle Cake', desc: 'Rich chocolate cake with truffle frosting', price: 199, image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=300&q=80', veg: true },
  { id: 122, category: 'Coffee', name: 'Cappuccino', desc: 'Fresh espresso with steamed milk foam', price: 149, image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=300&q=80', veg: true },
  { id: 123, category: 'Shakes', name: 'Chocolate Shake', desc: 'Creamy chocolate shake topped with cocoa', price: 179, image: '/shakes.jpg', veg: true },
  { id: 124, category: 'Shakes', name: 'Mango Shake', desc: 'Fresh mango shake blended with chilled milk', price: 169, image: 'https://images.unsplash.com/photo-1623065422902-30a2d299bbe4?auto=format&fit=crop&w=300&q=80', veg: true },
]

const generatedDishNames = [
  'Butter Naan', 'Garlic Naan', 'Tandoori Roti', 'Jeera Rice', 'Veg Pulao', 'Chicken 65',
  'Chicken Tikka', 'Tandoori Chicken', 'Veg Manchurian', 'Chilli Paneer', 'Hakka Noodles',
  'Kadai Paneer', 'Palak Paneer', 'Shahi Paneer', 'Chole Bhatura', 'Pav Bhaji',
  'Aloo Paratha', 'Cheese Paratha', 'Onion Uttapam', 'Paper Roast Dosa', 'Rava Dosa',
  'Upma', 'Podi Idli', 'Mini Meals', 'Veg Thali', 'Chicken Thali', 'Mutton Biryani',
  'Egg Biryani', 'Veg Biryani', 'Hyderabadi Chicken Biryani', 'Malai Chaap',
  'Paneer Tikka', 'Chicken Shawarma', 'Veg Shawarma', 'Falafel Wrap', 'Chicken Wings',
  'Fish Fry', 'Grilled Chicken', 'Loaded Fries', 'Cheese Fries', 'Peri Peri Fries',
  'Margherita Pizza', 'Corn Pizza', 'Cheese Burst Pizza', 'Paneer Pizza',
  'Double Cheese Burger', 'Chicken Burger', 'Aloo Tikki Burger', 'French Fries',
  'Spring Rolls', 'Chilli Chicken', 'Dragon Chicken', 'Hot Garlic Chicken',
  'Fried Momos', 'Steamed Momos', 'Chicken Momos', 'Paneer Momos', 'Korean Chicken',
  'Tacos', 'Nachos', 'Quesadilla', 'Cheese Pasta', 'Red Sauce Pasta', 'White Sauce Pasta',
  'Mushroom Soup', 'Tomato Soup', 'Corn Soup', 'Green Salad', 'Fruit Bowl',
  'Caesar Salad', 'Chicken Salad', 'Oatmeal Bowl', 'Fruit Smoothie',
  'Vanilla Ice Cream', 'Chocolate Ice Cream', 'Butterscotch Sundae', 'Rasmalai',
  'Kheer', 'Hot Gulab Jamun', 'Cheesecake', 'Chocolate Mousse', 'Fruit Custard',
  'Blueberry Muffin', 'Cup Cake', 'Black Forest Cake', 'Brownie Sundae',
  'Cold Coffee', 'Caramel Latte', 'Mocha', 'Masala Chai', 'Green Tea',
  'Badam Milk', 'Oreo Shake', 'Strawberry Shake', 'Blueberry Shake',
  'Fresh Lime Soda', 'Mint Lemonade', 'Tender Coconut', 'Kulcha with Chole',
]

const dishCategories = [
  'North Indian', 'North Indian', 'North Indian', 'North Indian', 'North Indian', 'Biryani',
  'Biryani', 'Biryani', 'Chinese', 'Chinese', 'Chinese', 'North Indian',
  'North Indian', 'North Indian', 'North Indian', 'North Indian', 'North Indian',
  'North Indian', 'South Indian', 'South Indian', 'South Indian', 'South Indian',
  'South Indian', 'South Indian', 'North Indian', 'Biryani', 'Biryani',
  'Biryani', 'Biryani', 'Biryani', 'North Indian', 'North Indian', 'Rolls',
  'Rolls', 'Rolls', 'Burger', 'North Indian', 'Burger', 'Burger', 'Burger',
  'Burger', 'Pizza', 'Pizza', 'Pizza', 'Pizza', 'Burger', 'Burger', 'Burger',
  'Burger', 'Chinese', 'Chinese', 'Chinese', 'Chinese', 'Chinese', 'Chinese',
  'Chinese', 'Chinese', 'Chinese', 'Chinese', 'Chinese', 'Chinese', 'Chinese',
  'Healthy', 'Healthy', 'Healthy', 'Healthy', 'Healthy', 'Healthy', 'Healthy',
  'Healthy', 'Healthy', 'Desserts', 'Desserts', 'Desserts', 'Desserts',
  'Desserts', 'Desserts', 'Desserts', 'Desserts', 'Desserts', 'Cake',
  'Cake', 'Cake', 'Cake', 'Coffee', 'Coffee', 'Coffee', 'Coffee', 'Coffee',
  'Shakes', 'Shakes', 'Shakes', 'Shakes', 'Coffee', 'Coffee', 'Healthy', 'North Indian',
]

const generatedMenuItems = generatedDishNames.map((name, index) => {
  const category = dishCategories[index] || 'North Indian'
  const price = 89 + ((index * 37) % 190)
  return {
    id: 300 + index,
    category,
    name,
    desc: `Fresh ${name.toLowerCase()} served hot and ready to enjoy`,
    price: Math.round(price / 10) * 10,
    image: baseMenuItems[index % baseMenuItems.length].image,
    veg: index % 5 !== 1 && index % 7 !== 3,
    popular: index % 9 === 0,
  }
})

const menuItems = [
  ...baseMenuItems.map(item => ({
    ...item,
    price: Math.max(79, Math.round((item.price * 0.72) / 10) * 10),
  })),
  ...generatedMenuItems,
]

const demoOrders = [
  { id: 'SWG10482', date: 'Today, 12:45 PM', restaurant: 'The Biryani House', items: ['Classic Chicken Biryani', 'Gulab Jamun'], total: 348, status: 'Delivered', payment: 'UPI' },
  { id: 'SWG10361', date: 'Yesterday, 8:20 PM', restaurant: 'Pizza Paradise', items: ['Farmhouse Pizza', 'Garlic Bread'], total: 612, status: 'Delivered', payment: 'Card' },
  { id: 'SWG10244', date: '18 Dec, 1:10 PM', restaurant: 'Dosa Adda', items: ['Masala Dosa', 'Filter Coffee'], total: 228, status: 'Delivered', payment: 'Cash' },
]

const defaultBudget = {
  period: 'monthly',
  amount: 3000,
  periodStart: new Date().toISOString().slice(0, 10),
  spent: 0,
  history: [],
}

const DELIVERY_FEE = 49

const BUDDY_OFFERS = [
  { code: 'SWIGGY60', title: '60% OFF up to ₹120', minimum: 249 },
  { code: 'FLAT125', title: 'Flat ₹125 OFF', minimum: 499 },
  { code: 'FREEDEL', title: 'Free delivery', minimum: 0, saving: DELIVERY_FEE },
  { code: 'BOGO', title: 'Buy 1 Get 1', minimum: 299 },
]

const demoOrderIds = new Set(demoOrders.map(order => order.id))

const planDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const snackCategories = ['Desserts', 'Cake', 'Coffee', 'Shakes']

function isRealMenuPrice(item) {
  return item && typeof item.name === 'string' && Number.isFinite(Number(item.price))
}

function sortMenuByPrice(menuItems) {
  return (Array.isArray(menuItems) ? menuItems : [])
    .filter(isRealMenuPrice)
    .map(item => ({ ...item, price: Math.round(Number(item.price)) }))
    .sort((a, b) => a.price - b.price || a.name.localeCompare(b.name))
}

function uniqueByName(items) {
  return [...new Map(items.map(item => [item.name, item])).values()]
}

function getLiveMenuPicks(menuItems, dailyLimit, count = 4) {
  const sorted = sortMenuByPrice(menuItems)
  const mains = sorted.filter(item => !snackCategories.includes(item.category))
  const pool = uniqueByName(mains.length ? mains : sorted)
  const affordable = pool.filter(item => item.price <= dailyLimit)
  return (affordable.length ? affordable : pool).slice(0, count)
}

function buildMealPlan(menuItems, metrics) {
  const sorted = sortMenuByPrice(menuItems)
  const mains = sorted.filter(item => !snackCategories.includes(item.category))
  const pool = uniqueByName(mains.length ? mains : sorted)
  if (!pool.length) return []
  const dailyBudget = Math.max(Number(metrics?.safePerDay) || 0, 0)
  const affordable = pool.filter(item => item.price <= dailyBudget)
  const choices = affordable.length ? affordable : pool
  const seed = new Date().getDate()
  const used = new Set()
  return planDays.map((day, index) => {
    const start = (seed + index * 3) % choices.length
    let item = null
    for (let offset = 0; offset < choices.length; offset++) {
      const candidate = choices[(start + offset) % choices.length]
      if (!used.has(candidate.name)) { item = candidate; break }
    }
    if (!item) {
      used.clear()
      item = choices[start]
    }
    used.add(item.name)
    return {
      day,
      meal: item.name,
      category: item.category,
      cost: item.price,
      withinDailyBudget: item.price <= dailyBudget,
    }
  })
}

function buildRecipePicks(menuItems, metrics) {
  const sorted = sortMenuByPrice(menuItems)
  const baseItems = sorted.filter(item => Number(item.id) < 300)
  const pool = baseItems.length >= 4 ? baseItems : sorted
  const dailyBudget = Math.max(Number(metrics?.safePerDay) || 0, 0)
  const affordable = pool.filter(item => item.price <= Math.max(dailyBudget, 100))
  const source = affordable.length >= 4 ? affordable : pool
  const seenCategories = new Set()
  const picks = []
  for (const item of source) {
    if (seenCategories.has(item.category)) continue
    seenCategories.add(item.category)
    picks.push(item)
    if (picks.length === 6) break
  }
  return picks
}

const H2C_OPTION_LABELS = { express: 'Express', scheduled: 'Scheduled', pooled: 'Smart Pooled' }

function readAppRoute() {
  try {
    const path = window.location.pathname.replace(/\/+$/, '') || '/'
    const search = window.location.search || ''
    if (path === '/h2c/parent') return { name: 'h2c-parent', search }
    if (path === '/h2c') {
      const params = new URLSearchParams(search)
      return {
        name: 'h2c',
        search,
        mode: params.get('mode') || '',
        booking: params.get('booking') || '',
        rebook: params.get('rebook') || '',
      }
    }
    return { name: 'home', search: '' }
  } catch {
    return { name: 'home', search: '' }
  }
}

function buildBuddyLocalReply(rawQuestion, { menuItems, metrics, cart, cartTotal, mealPlan, h2cSummary }) {
  const question = String(rawQuestion || '').toLowerCase()
  const menu = sortMenuByPrice(menuItems)
  const remaining = Number(metrics.remaining) || 0
  const safePerDay = Number(metrics.safePerDay) || 0
  const picks = getLiveMenuPicks(menu, safePerDay > 0 ? safePerDay : 0, 4)
  const allWithinDailyBudget = safePerDay > 0 && picks.length > 0 && picks.every(item => item.price <= safePerDay)
  const dishList = picks.map(item => `${item.name} ₹${item.price}`).join(', ')
  const cartItems = Array.isArray(cart) ? cart : []
  const cartSubtotal = Number(cartTotal) || 0
  const deliveryFee = cartItems.length ? DELIVERY_FEE : 0
  const offers = BUDDY_OFFERS
  const rupee = value => `₹${Math.round(Number(value) || 0)}`
  const h2c = h2cSummary || {}
  const comparison = h2c.comparison
  const asksH2C = /h2c|lunchbox|lunch box|bring my lunch|homemade lunch|home 2 campus/.test(question)
  const asksCompare = question.includes('compare') && Boolean(comparison)

  if (comparison && (asksH2C || asksCompare)) {
    const c = comparison
    const parts = []
    parts.push(`Cheapest guaranteed H2C option: ${c.cheapestGuaranteedH2COption.label} at ${rupee(c.cheapestGuaranteedH2COption.fee)} (${c.distanceKm} km, about ${c.travelMinutes} min).`)
    if (c.restaurant) {
      parts.push(`Cheapest live restaurant meal: ${c.restaurant.dishName} ${rupee(c.restaurant.dishPrice)} + ${rupee(c.restaurant.deliveryFee)} delivery = ${rupee(c.restaurant.total)}.`)
    }
    parts.push(`Recommended for your budget: ${c.recommended.label} at ${rupee(c.recommended.fee)}. Budget remaining after it: ${rupee(c.budgetAfterRecommended)} (${rupee(c.dailySafeAfterRecommended)}/day safe).`)
    if (c.poolSuggestion) {
      parts.push(`Smart Pooled: ${rupee(c.poolSuggestion.feePerStudentWithOneBuddy)} per student with 1 nearby student and ${rupee(c.poolSuggestion.feePerStudentWithTwoBuddies)} with 2, saving up to ${rupee(c.poolSuggestion.savingsVsExpressWithOneBuddy)} vs Express (pool match is not guaranteed).`)
    }
    parts.push(`Express ${rupee(c.expressFee)} · Scheduled ${rupee(c.scheduledFee)}.`)
    return parts.map(part => `- ${part}`).join('\n')
  }
  if (asksH2C) {
    const activeCount = Array.isArray(h2c.activeBookings) ? h2c.activeBookings.length : 0
    return `No saved H2C route is available yet to compare lunchbox charges with restaurant meal totals.${activeCount ? ` You have ${activeCount} active H2C booking(s).` : ''} Add your home pickup and college drop in H2C, or use Bring My Lunch to start. Budget remaining: ${rupee(remaining)} (${rupee(safePerDay)}/day).`
  }

  if (question.includes('recipe') || question.includes('cook') || question.includes('ingredients')) {
    const pick = picks[0]
    return pick
      ? `${pick.name} is on the live menu for ${rupee(pick.price)} — ${pick.desc}`
      : 'No live menu items are available right now.'
  }
  if (question.includes('pool') || question.includes('hostel') || question.includes('share')) {
    if (!cartItems.length) {
      return `Add items to your cart to see the live delivery fee split. Live picks within your budget: ${dishList || 'none available'}.`
    }
    return `Your cart has ${cartItems.reduce((sum, item) => sum + Number(item.qty), 0)} item(s) with a ${rupee(deliveryFee)} delivery fee. Splitting it across your hostel or group lowers the per-person share. Live value picks: ${dishList}.`
  }
  if (question.includes('coupon') || question.includes('offer')) {
    return `Live offers: ${offers.map(item => `${item.code} — ${item.title} (min ${rupee(item.minimum)})`).join('; ')}.`
  }
  if (question.includes('plan') || question.includes('week')) {
    if (!mealPlan?.length) return 'No live menu items are available to plan meals right now.'
    const planTotal = mealPlan.reduce((sum, item) => sum + item.cost, 0)
    return `Live 7-day plan from the current menu (total ${rupee(planTotal)}): ${mealPlan.map(item => `${item.day.slice(0, 3)} ${item.meal} ${rupee(item.cost)}`).join(', ')}. Safe/day: ${rupee(safePerDay)}.`
  }
  if (question.includes('cheap') || question.includes('alternative') || question.includes('meal') || question.includes('affordable') || question.includes('suggest')) {
    return picks.length
      ? allWithinDailyBudget
        ? `Live affordable picks: ${dishList}. Each pick is within your ${rupee(safePerDay)}/day safe-to-spend (${rupee(remaining)} total remaining).`
        : `Lowest live menu picks: ${dishList}. Your safe-to-spend is ${rupee(safePerDay)}/day and ${rupee(remaining)} total remaining.`
      : 'No live menu items are available right now.'
  }
  if (question.includes('cart') || question.includes('order')) {
    if (!cartItems.length) {
      return `Your cart is empty. Budget remaining: ${rupee(remaining)} (${rupee(safePerDay)}/day). Live picks: ${dishList || 'none available'}.`
    }
    return `Your cart: ${cartItems.map(item => `${item.qty} × ${item.name} at ${rupee(item.price)} each`).join(', ')}. Subtotal ${rupee(cartSubtotal)}, delivery ${rupee(deliveryFee)}, estimated total ${rupee(cartSubtotal + deliveryFee)}. Budget remaining: ${rupee(remaining)}.`
  }
  const amount = Number(question.match(/\d+/)?.[0])
  if (Number.isFinite(amount) && amount > 0) {
    const eligible = offers.filter(item => amount >= item.minimum)
    const nextOffer = offers.filter(item => amount < item.minimum).sort((a, b) => a.minimum - b.minimum)[0]
    if (eligible.length) {
      return `With ${rupee(amount)}, live offers you qualify for: ${eligible.map(item => `${item.code} (${item.title})`).join('; ')}.`
    }
    if (nextOffer) {
      return `With ${rupee(amount)}, add ${rupee(nextOffer.minimum - amount)} more to unlock ${nextOffer.code} (${nextOffer.title}).`
    }
  }
  return `You have ${rupee(remaining)} remaining (${rupee(safePerDay)}/day). Live menu picks: ${dishList || 'none available'}.`
}

function loadBudget() {
  try {
    const saved = window.localStorage.getItem('swiggy-budget')
    if (!saved) return defaultBudget
    const parsed = JSON.parse(saved)
    delete parsed.mealPlan
    return { ...defaultBudget, ...parsed, history: Array.isArray(parsed.history) ? parsed.history : [] }
  } catch {
    return defaultBudget
  }
}

function getBudgetMetrics(budget) {
  const now = new Date()
  const start = new Date(`${budget.periodStart}T00:00:00`)
  const periodDays = budget.period === 'weekly' ? 7 : 30
  const elapsed = Math.max(0, Math.floor((now - start) / 86400000))
  const daysRemaining = Math.max(1, periodDays - elapsed)
  const remaining = Math.max(Number(budget.amount) - Number(budget.spent), 0)
  const safePerDay = Math.max(Math.floor(remaining / daysRemaining), 0)
  const percentage = budget.amount > 0 ? Math.min((budget.spent / budget.amount) * 100, 100) : 0
  const indicator = percentage >= 90 ? 'red' : percentage >= 70 ? 'yellow' : 'green'
  return { daysRemaining, remaining, safePerDay, percentage, indicator }
}

function App() {
  const [page, setPage] = useState('home')
  const [cart, setCart] = useState([])
  const [cartOpen, setCartOpen] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [selectedRestaurant, setSelectedRestaurant] = useState(null)
  const [search, setSearch] = useState('')
  const [liked, setLiked] = useState([])
  const [filter, setFilter] = useState('All')
  const [homeFilter, setHomeFilter] = useState('All')
  const [locationOpen, setLocationOpen] = useState(false)
  const [location, setLocation] = useState({ main: 'Choose location', detail: 'Set your delivery location', lat: null, lng: null })
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [orderPlaced, setOrderPlaced] = useState(false)
  const [budgetBuddyOpen, setBudgetBuddyOpen] = useState(false)
  const [budget, setBudget] = useState(loadBudget)
  const [accountSection, setAccountSection] = useState('')
  const [demoUser, setDemoUser] = useState(() => window.localStorage.getItem('swiggy-demo-user'))
  const [addressEditOpen, setAddressEditOpen] = useState(false)
  const [returnToAddressEditor, setReturnToAddressEditor] = useState(false)
  const [savedAddress, setSavedAddress] = useState(() => {
    try {
      const saved = window.localStorage.getItem('swiggy-saved-address')
      if (!saved) return null
      const parsed = JSON.parse(saved)
      if (parsed?.main === 'Koramangala' && parsed?.detail === 'Bengaluru, Karnataka') return null
      return parsed
    } catch {
      return null
    }
  })
  const [orders, setOrders] = useState(() => {
    try {
      const saved = window.localStorage.getItem('swiggy-order-history')
      return saved ? JSON.parse(saved) : demoOrders
    } catch {
      return demoOrders
    }
  })
  const [route, setRoute] = useState(readAppRoute)
  const [h2cBookings, setH2cBookings] = useState(loadH2CBookings)
  const [h2cProfile, setH2cProfile] = useState(loadH2CProfile)
  const h2cBookingsRef = useRef(h2cBookings)
  const locationRestaurants = useMemo(() => createLocalRestaurants(location.main), [location.main])

  useEffect(() => {
    if (savedAddress) {
      window.localStorage.setItem('swiggy-saved-address', JSON.stringify(savedAddress))
    } else {
      window.localStorage.removeItem('swiggy-saved-address')
    }
  }, [savedAddress])

  useEffect(() => {
    const now = new Date()
    const start = new Date(`${budget.periodStart}T00:00:00`)
    const periodDays = budget.period === 'weekly' ? 7 : 30
    const elapsed = Math.floor((now - start) / 86400000)
    if (elapsed >= periodDays) {
      setBudget(previous => ({
        ...previous,
        periodStart: now.toISOString().slice(0, 10),
        spent: 0,
        history: [],
      }))
    } else {
      window.localStorage.setItem('swiggy-budget', JSON.stringify(budget))
    }
  }, [budget])

  useEffect(() => {
    const onPop = () => {
      setRoute(readAppRoute())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    const titles = {
      h2c: 'H2C · Home 2 Campus — Swiggy',
      'h2c-parent': 'Parent Confirmation · H2C — Swiggy',
    }
    document.title = titles[route.name] || 'Swiggy — Good food is just a few clicks away'
  }, [route.name])

  useEffect(() => {
    h2cBookingsRef.current = h2cBookings
    try {
      window.localStorage.setItem(H2C_STORAGE_KEYS.bookings, JSON.stringify(h2cBookings))
    } catch {
      // localStorage can be unavailable in private browsing; H2C still works in memory.
    }
  }, [h2cBookings])

  useEffect(() => {
    try {
      window.localStorage.setItem(H2C_STORAGE_KEYS.profile, JSON.stringify(h2cProfile))
    } catch {
      // ignore storage failures
    }
  }, [h2cProfile])

  useEffect(() => {
    const onStorage = event => {
      if (event.key === H2C_STORAGE_KEYS.bookings) {
        const next = loadH2CBookings()
        h2cBookingsRef.current = next
        setH2cBookings(next)
      } else if (event.key === H2C_STORAGE_KEYS.profile) {
        setH2cProfile(loadH2CProfile())
      } else if (event.key === 'swiggy-budget' && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue)
          if (parsed && typeof parsed === 'object') setBudget(previous => ({ ...previous, ...parsed }))
        } catch {
          // ignore malformed cross-tab budget payloads
        }
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    const tick = () => {
      const current = h2cBookingsRef.current || []
      if (!current.length) return
      const result = advanceH2CBookings(current, new Date())
      if (!result || result.bookings === current) return
      h2cBookingsRef.current = result.bookings
      setH2cBookings(result.bookings)
      for (const credit of result.credits || []) {
        setBudget(previous => applyH2CBudgetEntry(previous, credit))
      }
    }
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const h2cAssistantSummary = useMemo(
    () => summarizeH2CForAssistant({
      profile: h2cProfile,
      bookings: h2cBookings,
      menuItems,
      metrics: getBudgetMetrics(budget),
      budget,
    }),
    [h2cProfile, h2cBookings, budget, menuItems]
  )

  const updateSelectedLocation = (next) => {
    setLocation(next)
    setSelectedRestaurant(null)
    setLocationOpen(false)
    if (returnToAddressEditor) {
      setSavedAddress(previous => ({
        ...previous,
        line: next.main === 'Current location' ? 'Current location' : (previous?.line || ''),
        main: next.main,
        detail: next.detail,
        lat: next.lat,
        lng: next.lng,
      }))
      setAddressEditOpen(true)
      setReturnToAddressEditor(false)
    }
  }

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0)
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0)

  const filteredRestaurants = useMemo(() => {
    return locationRestaurants.filter(r => {
      const query = search.toLowerCase()
      const restaurantMatches = r.name.toLowerCase().includes(query) ||
        r.cuisine.toLowerCase().includes(query) ||
        r.category.toLowerCase().includes(query)
      const dishMatches = menuItems.some(item =>
        item.category === r.category &&
        (item.name.toLowerCase().includes(query) || item.category.toLowerCase().includes(query))
      )
      const matchesSearch = restaurantMatches || dishMatches
      const matchesFilter = filter === 'All' || (filter === 'Pure Veg' ? r.veg : true)
      return matchesSearch && matchesFilter
    })
  }, [search, filter, locationRestaurants])

  const addToCart = (item, restaurantName) => setCart(prev => {
    const found = prev.find(i => i.id === item.id)
    return found ? prev.map(i => i.id === item.id ? { ...i, qty: i.qty + 1 } : i) : [...prev, { ...item, qty: 1, restaurant: restaurantName || '' }]
  })
  const changeQty = (id, delta) => setCart(prev => prev.map(i => i.id === id ? { ...i, qty: i.qty + delta } : i).filter(i => i.qty > 0))
  const toggleLike = id => setLiked(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  const navigate = (next) => {
    if (window.location.pathname !== '/' || window.location.search) {
      window.history.pushState({}, '', '/')
      setRoute(readAppRoute())
    }
    setPage(next)
    setSelectedRestaurant(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const applyBudgetEntry = (entry) => {
    if (!entry) return
    setBudget(previous => applyH2CBudgetEntry(previous, entry))
  }

  const commitH2CBookings = (nextBookings) => {
    h2cBookingsRef.current = nextBookings
    setH2cBookings(nextBookings)
  }

  const goRoute = (path, options = {}) => {
    if (options.replace) window.history.replaceState({}, '', path)
    else window.history.pushState({}, '', path)
    setRoute(readAppRoute())
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openH2C = (options = {}) => {
    const params = new URLSearchParams()
    if (options.mode) params.set('mode', options.mode)
    if (options.booking) params.set('booking', options.booking)
    if (options.rebook) params.set('rebook', options.rebook)
    const query = params.toString()
    setBudgetBuddyOpen(false)
    goRoute(`/h2c${query ? `?${query}` : ''}`)
  }

  const exitH2C = () => {
    goRoute('/')
  }

  const saveH2CProfile = (patch) => {
    setH2cProfile(previous => normalizeH2CProfile({ ...previous, ...patch }))
  }

  const replaceH2CBooking = (nextBooking) => {
    if (!nextBooking?.id) return
    const current = h2cBookingsRef.current || []
    commitH2CBookings(current.map(item => (item.id === nextBooking.id ? nextBooking : item)))
  }

  const commitH2CBooking = (record, ownerUpdates = [], ownerCredits = []) => {
    const current = h2cBookingsRef.current || []
    const updates = new Map((ownerUpdates || []).map(item => [item.id, item]))
    const merged = current.map(item => updates.get(item.id) || item)
    commitH2CBookings([record, ...merged.filter(item => item.id !== record.id)])
    if (record.payment?.paidAmount > 0) {
      applyBudgetEntry({
        ref: `h2c:${record.id}:pay`,
        bookingId: record.id,
        type: 'charge',
        amount: record.payment.paidAmount,
        restaurant: `H2C Lunchbox (${H2C_OPTION_LABELS[record.delivery?.option] || 'Delivery'})`,
        at: record.payment.paidAt || record.createdAt,
      })
    }
    for (const credit of ownerCredits || []) applyBudgetEntry(credit)
  }

  const handleH2CParentAction = (bookingId, parentAction) => {
    const current = h2cBookingsRef.current || []
    const target = current.find(item => item.id === bookingId)
    if (!target) return { ok: false, error: 'Booking not found in this browser.' }
    const result = applyParentActionToBooking(target, parentAction, new Date())
    if (result.error) return { ok: false, error: result.error }
    commitH2CBookings(current.map(item => (item.id === bookingId ? result.booking : item)))
    if (result.credit) applyBudgetEntry(result.credit)
    return { ok: true, booking: result.booking }
  }

  return (
    <div className="app" data-astryx-theme="neutral" data-astryx-mode="light">
      {route.name !== 'h2c-parent' && (
      <header className="header">
        <div className="header-inner">
          <button className="brand" onClick={() => navigate('home')} aria-label="Go to home">
            <span className="brand-mark">S</span>
            <span className="brand-name">SWIGGY</span>
          </button>
          <button className="location" onClick={() => setLocationOpen(true)}>
            <span className="location-main">{location.main}</span>
            <span className="location-detail">{location.detail}</span>
            <ChevronDown size={16} />
          </button>
          <nav className="desktop-nav">
            <button onClick={() => navigate('home')} className={route.name === 'home' && page === 'home' && !selectedRestaurant ? 'active' : ''}><Home size={18} />Home</button>
            <button onClick={() => openH2C()} className={`nav-h2c ${route.name === 'h2c' ? 'active' : ''}`} aria-label="Home 2 Campus lunchbox delivery"><LunchboxIcon size={19} className="nav-h2c-icon" /><span>H2C</span></button>
            <button onClick={() => navigate('search')} className={page === 'search' ? 'active' : ''}><Search size={18} />Search</button>
            <button onClick={() => navigate('offers')} className={page === 'offers' ? 'active' : ''}><BadgePercent size={18} />Offers</button>
            <button onClick={() => navigate('account')} className={page === 'account' ? 'active' : ''}><CircleUserRound size={18} />{demoUser ? demoUser : 'Sign In'}</button>
            <button className="cart-button" onClick={() => setCartOpen(true)}><ShoppingBag size={18} />Cart{cartCount > 0 && <b>{cartCount}</b>}</button>
          </nav>
        </div>
      </header>
      )}

      <main className={route.name === 'h2c' ? 'h2c-route-main' : route.name === 'h2c-parent' ? 'h2c-parent-main' : ''}>
        {route.name === 'h2c-parent' ? (
          <H2CParentPage
            onExit={exitH2C}
            bookings={h2cBookings}
            onParentAction={handleH2CParentAction}
          />
        ) : route.name === 'h2c' ? (
          <H2CPage
            key={route.search || 'h2c'}
            LocationModal={LocationModal}
            profile={h2cProfile}
            onSaveProfile={saveH2CProfile}
            bookings={h2cBookings}
            onCommitBooking={commitH2CBooking}
            onReplaceBooking={replaceH2CBooking}
            onBudgetEntry={applyBudgetEntry}
            savedAddress={savedAddress}
            location={location}
            menuItems={menuItems}
            budgetMetrics={getBudgetMetrics(budget)}
            initialMode={route.mode}
            initialBookingId={route.booking}
            initialRebookId={route.rebook}
            onExit={exitH2C}
          />
        ) : selectedRestaurant ? (
          <RestaurantDetail restaurant={selectedRestaurant} onBack={() => setSelectedRestaurant(null)} cart={cart} addToCart={addToCart} changeQty={changeQty} />
        ) : page === 'search' ? (
          <SearchPage search={search} setSearch={setSearch} filtered={filteredRestaurants} filter={filter} setFilter={setFilter} onOpen={setSelectedRestaurant} liked={liked} toggleLike={toggleLike} budget={budget} />
        ) : page === 'offers' ? (
          <OffersPage onOpen={setSelectedRestaurant} liked={liked} toggleLike={toggleLike} restaurants={locationRestaurants} />
        ) : page === 'account' ? (
          <AccountPage onLogin={() => setLoginOpen(true)} demoUser={demoUser} onLogout={() => { window.localStorage.removeItem('swiggy-demo-user'); setDemoUser('') }} liked={liked} restaurants={locationRestaurants} section={accountSection} setSection={setAccountSection} onOpen={setSelectedRestaurant} orders={orders} address={savedAddress} onEditAddress={() => setAddressEditOpen(true)} budget={budget} setBudget={setBudget} menuItems={menuItems} h2cProfile={h2cProfile} h2cBookings={h2cBookings} onH2CNew={() => openH2C()} onH2CTrack={bookingId => openH2C({ booking: bookingId })} onH2CBookAgain={booking => openH2C({ rebook: booking?.id || '' })} onH2CSaveProfile={saveH2CProfile} LocationModal={LocationModal} />
        ) : (
          <HomePage onOpen={setSelectedRestaurant} liked={liked} toggleLike={toggleLike} setPage={navigate} filter={homeFilter} setFilter={setHomeFilter} restaurants={locationRestaurants} locationName={location.main} onH2C={openH2C} />
        )}
      </main>

      {route.name !== 'h2c-parent' && (
      <nav className="mobile-nav">
        <button className={page === 'home' && route.name === 'home' ? 'active' : ''} onClick={() => navigate('home')}><Home size={21} /><span>Home</span></button>
        <button className={route.name === 'h2c' ? 'active' : ''} onClick={() => openH2C()}><LunchboxIcon size={21} /><span>H2C</span></button>
        <button className={page === 'search' ? 'active' : ''} onClick={() => navigate('search')}><Search size={21} /><span>Search</span></button>
        <button className={page === 'offers' ? 'active' : ''} onClick={() => navigate('offers')}><BadgePercent size={21} /><span>Offers</span></button>
        <button onClick={() => setCartOpen(true)}><ShoppingBag size={21} /><span>Cart</span>{cartCount > 0 && <b>{cartCount}</b>}</button>
        <button className={page === 'account' ? 'active' : ''} onClick={() => navigate('account')}><User size={21} /><span>Account</span></button>
      </nav>
      )}

      {cartOpen && <CartDrawer cart={cart} total={cartTotal} onClose={() => setCartOpen(false)} changeQty={changeQty} onCheckout={() => { setCartOpen(false); setCheckoutOpen(true) }} location={location} address={savedAddress} budget={budget} />}
      {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} onDemo={() => { window.localStorage.setItem('swiggy-demo-user', 'Demo'); setDemoUser('Demo'); setLoginOpen(false); navigate('account') }} />}
      {locationOpen && <LocationModal location={location} onClose={() => { setLocationOpen(false); setReturnToAddressEditor(false) }} onSelect={updateSelectedLocation} />}
      {addressEditOpen && <AddressModal address={savedAddress} onClose={() => setAddressEditOpen(false)} onSave={(next) => { setSavedAddress(next); setLocation({ main: next.main, detail: next.detail, lat: next.lat, lng: next.lng }); setAddressEditOpen(false) }} onChooseLocation={() => { setAddressEditOpen(false); setReturnToAddressEditor(true); setLocationOpen(true) }} />}
      {checkoutOpen && <CheckoutModal total={cartTotal} location={location} address={savedAddress} onClose={() => setCheckoutOpen(false)} onPlace={(payment, coupon, discount) => {
        const now = new Date()
        const deliveryAddress = savedAddress
          ? `${savedAddress.line}, ${savedAddress.main}, ${savedAddress.detail}`
          : location.main && location.main !== 'Choose location'
            ? `${location.main}, ${location.detail}`
            : 'Delivery address not set'
        const newOrder = {
          id: `SWG${String(Date.now()).slice(-5)}`,
          date: `Today, ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          restaurant: cart[0]?.restaurant || cart[0]?.name || 'Swiggy Order',
          items: cart.map(item => `${item.qty} × ${item.name}`),
          total: Math.max(cartTotal + 49 - discount, 0),
          status: 'Preparing',
          payment,
          coupon,
          address: deliveryAddress,
        }
        const nextOrders = [newOrder, ...orders]
        setOrders(nextOrders)
        window.localStorage.setItem('swiggy-order-history', JSON.stringify(nextOrders))
        setBudget(previous => {
          const historyEntry = {
            id: newOrder.id,
            date: newOrder.date,
            amount: newOrder.total,
            restaurant: newOrder.restaurant,
          }
          return {
            ...previous,
            spent: Number(previous.spent) + Number(newOrder.total),
            history: [historyEntry, ...(previous.history || [])].slice(0, 30),
          }
        })
        setOrderPlaced(true)
        setCart([])
        setCheckoutOpen(false)
      }} />}
      {orderPlaced && <OrderModal onClose={() => setOrderPlaced(false)} onTrack={() => { setOrderPlaced(false); setAccountSection('Tracking'); navigate('account') }} />}
      <BudgetBuddy
        open={budgetBuddyOpen}
        onToggle={() => setBudgetBuddyOpen(value => !value)}
        cartTotal={cartTotal}
        budget={budget}
        setBudget={setBudget}
        cart={cart}
        orders={orders}
        menuItems={menuItems}
        restaurants={locationRestaurants}
        h2cSummary={h2cAssistantSummary}
        onOpenH2C={() => openH2C()}
      />
    </div>
  )
}

function HomePage({ onOpen, liked, toggleLike, setPage, filter, setFilter, restaurants, locationName, onH2C }) {
  const [category, setCategory] = useState('All')
  const [recommendation, setRecommendation] = useState('Recommended')
  const visibleRestaurants = restaurants.filter(r => {
    if (category !== 'All' && r.category !== category) return false
    if (filter === 'Pure Veg') return r.veg
    if (filter === 'Fast Delivery') return parseInt(r.time) <= 25
    if (filter === 'Ratings 4.0+') return Number(r.rating) >= 4
    if (filter === 'Offers') return true
    return true
  })
  const recommendedRestaurants = [...visibleRestaurants].sort((a, b) => {
    if (recommendation === 'Top Rated') return Number(b.rating) - Number(a.rating)
    if (recommendation === 'Fastest') return parseInt(a.time) - parseInt(b.time)
    if (recommendation === 'Price: Low to High') return a.price.localeCompare(b.price, undefined, { numeric: true })
    return b.rating.length - a.rating.length
  })
  return (
    <>
      <section className="hero-banner">
        <div className="hero-copy">
          <span className="eyebrow">LUNCH SPECIALS</span>
          <h1>Good food is just<br />a few clicks away</h1>
          <p>Get 60% OFF on your first order</p>
          <button onClick={() => setPage('search')}>Explore now <span>→</span></button>
        </div>
        <div className="hero-dishes">
          <div className="hero-circle"></div>
          <img src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=600&q=90" alt="Fresh healthy bowl" />
        </div>
      </section>

      <H2CBanner
        onBringLunch={() => onH2C({})}
        onSchedule={() => onH2C({ mode: 'scheduled' })}
      />

      <section className="content-section categories-section">
        <div className="section-heading"><h2>What’s on your mind?</h2><div className="carousel-arrows"><button>‹</button><button>›</button></div></div>
        <div className="category-row">
          <button className={`category ${category === 'All' ? 'category-selected' : ''}`} onClick={() => setCategory('All')}>
            <div><Utensils size={54} /></div><span>All</span>
          </button>
          {categories.map(cat => (
            <button className={`category ${category === cat.name ? 'category-selected' : ''}`} key={cat.name} onClick={() => setCategory(cat.name)}>
              <div><img src={cat.image} alt={cat.name} /></div><span>{cat.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="content-section home-offers-section">
        <div className="section-heading"><h2>Offers for you</h2><button className="view-all-offers" onClick={() => setPage('offers')}>View all ›</button></div>
        <div className="home-offer-row">
          {homeOffers.map(offer => (
            <button className={`home-offer-card ${offer.tone}`} key={offer.code} onClick={() => setFilter('Offers')}>
              <span>{offer.label}</span><b>{offer.detail}</b><small>Use {offer.code}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="content-section">
        <div className="section-heading"><h2>Top restaurant chains near {locationName}</h2><div className="carousel-arrows"><button>‹</button><button>›</button></div></div>
        <div className="restaurant-row">
          {restaurants.slice(0, 5).map(r => <RestaurantCard key={r.id} r={r} onOpen={onOpen} liked={liked} toggleLike={toggleLike} />)}
        </div>
      </section>

      <section className="content-section">
        <div className="section-heading"><h2>{restaurants.length}+ restaurants and 100+ dishes near {locationName}</h2></div>
        <div className="filter-row">
          <button className={filter === 'All' ? 'selected' : ''} onClick={() => setFilter('All')}>All <SlidersHorizontal size={15} /></button>
          <button className={filter === 'Fast Delivery' ? 'selected' : ''} onClick={() => setFilter('Fast Delivery')}>Fast Delivery</button>
          <button className={filter === 'Ratings 4.0+' ? 'selected' : ''} onClick={() => setFilter('Ratings 4.0+')}>Ratings 4.0+</button>
          <button className={filter === 'Pure Veg' ? 'selected' : ''} onClick={() => setFilter('Pure Veg')}>Pure Veg</button>
          <button className={filter === 'Offers' ? 'selected' : ''} onClick={() => setFilter('Offers')}>Offers</button>
        </div>
        <div className="recommendation-row">
          <span>Recommendations</span>
          {['Recommended', 'Top Rated', 'Fastest', 'Price: Low to High'].map(option => (
            <button key={option} className={recommendation === option ? 'selected' : ''} onClick={() => setRecommendation(option)}>{option}</button>
          ))}
        </div>
        <div className="restaurant-grid">
          {recommendedRestaurants.map(r => <RestaurantCard key={r.id} r={r} onOpen={onOpen} liked={liked} toggleLike={toggleLike} />)}
        </div>
      </section>
    </>
  )
}

function RestaurantCard({ r, onOpen, liked, toggleLike }) {
  return (
    <article className="restaurant-card" onClick={() => onOpen(r)}>
      <div className="card-image">
        <img src={r.image} alt={r.name} />
        <span className="offer">{r.offer}</span>
        <button className={`heart ${liked.includes(r.id) ? 'liked' : ''}`} onClick={(e) => { e.stopPropagation(); toggleLike(r.id) }} aria-label="Add to favourites"><Heart size={19} fill={liked.includes(r.id) ? 'currentColor' : 'none'} /></button>
      </div>
      <div className="card-info">
        <h3>{r.name}</h3>
        <div className="rating-line"><span className="rating"><Star size={12} fill="currentColor" /> {r.rating}</span><span>{r.time}</span></div>
        <p>{r.cuisine}</p><p>{r.price}</p>
      </div>
    </article>
  )
}

function SearchPage({ search, setSearch, filtered, filter, setFilter, onOpen, liked, toggleLike, budget }) {
  const metrics = getBudgetMetrics(budget)
  const searchResults = filtered.filter(r => {
    if (filter === 'Rating 4.0+') return Number(r.rating) >= 4
    if (filter === 'Fast Delivery') return parseInt(r.time) <= 25
    if (filter === 'Within My Budget') {
      const price = Number(r.price.match(/\d+/)?.[0] || 0)
      return price <= Math.max(metrics.safePerDay, 200)
    }
    return filter === 'All' || (filter === 'Pure Veg' ? r.veg : true)
  })
  return (
    <section className="page-container">
      <div className="search-box"><Search size={21} /><input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Search for restaurants and food" />{search && <button onClick={() => setSearch('')}><X size={18} /></button>}</div>
      <div className="filter-row search-filters"><button className={filter === 'All' ? 'selected' : ''} onClick={() => setFilter('All')}>All</button><button className={filter === 'Pure Veg' ? 'selected' : ''} onClick={() => setFilter('Pure Veg')}>Pure Veg</button><button className={filter === 'Rating 4.0+' ? 'selected' : ''} onClick={() => setFilter('Rating 4.0+')}>Rating 4.0+</button><button className={filter === 'Fast Delivery' ? 'selected' : ''} onClick={() => setFilter('Fast Delivery')}>Fast Delivery</button><button className={filter === 'Within My Budget' ? 'selected' : ''} onClick={() => setFilter('Within My Budget')}>Within My Budget</button></div>
      <h2 className="page-title">{search ? `Results for “${search}”` : 'Popular near you'}</h2>
      {searchResults.length ? <div className="restaurant-grid">{searchResults.map(r => <RestaurantCard key={r.id} r={r} onOpen={onOpen} liked={liked} toggleLike={toggleLike} />)}</div> : <div className="empty-state"><Search size={38} /><h3>No results found</h3><p>Try another dish or restaurant</p></div>}
    </section>
  )
}

function OffersPage({ onOpen, liked, toggleLike, restaurants }) {
  return (
    <section className="page-container">
      <h2 className="page-title">Offers for you</h2>
      <div className="offer-grid">
        {[
          { title: '60% OFF up to ₹120', code: 'SWIGGY60', detail: 'Valid on orders above ₹249' },
          { title: 'Flat ₹125 OFF', code: 'FLAT125', detail: 'Valid on orders above ₹499' },
          { title: 'Free delivery', code: 'FREEDEL', detail: 'Save ₹49 on delivery fee' },
          { title: 'Buy 1 Get 1', code: 'BOGO', detail: 'Valid on selected restaurants' },
        ].map((offer, i) => (
          <button className="offer-card" key={offer.code} onClick={() => onOpen(restaurants[i])}>
            <span>EXCLUSIVE</span><h3>{offer.title}</h3><p>{offer.detail}</p><b className="offer-code">Use code: {offer.code}</b>
          </button>
        ))}
      </div>
      <h2 className="page-title">Top offers near you</h2>
      <div className="restaurant-grid">{restaurants.slice(0, 4).map(r => <RestaurantCard key={r.id} r={r} onOpen={onOpen} liked={liked} toggleLike={toggleLike} />)}</div>
    </section>
  )
}

function AccountPage({ onLogin, demoUser, onLogout, liked, restaurants, section, setSection, onOpen, orders, address, onEditAddress, budget, setBudget, menuItems, h2cProfile, h2cBookings, onH2CNew, onH2CTrack, onH2CBookAgain, onH2CSaveProfile, LocationModal }) {
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [trackingStage, setTrackingStage] = useState(1)
  const [etaMinutes, setEtaMinutes] = useState(24)
  const latestOrder = orders[0]
  const metrics = getBudgetMetrics(budget)
  const mealPlan = buildMealPlan(menuItems, metrics)

  useEffect(() => {
    if (section !== 'Tracking') return
    setTrackingStage(1)
    setEtaMinutes(24)
    const stageTimer = window.setInterval(() => {
      setTrackingStage(current => Math.min(current + 1, 4))
    }, 12000)
    const etaTimer = window.setInterval(() => {
      setEtaMinutes(current => Math.max(current - 1, 1))
    }, 30000)
    return () => {
      window.clearInterval(stageTimer)
      window.clearInterval(etaTimer)
    }
  }, [section])

  return (
    <section className="account-page">
      <div className="account-hero"><div><span>{demoUser ? 'WELCOME BACK' : 'WELCOME TO SWIGGY'}</span><h2>{demoUser ? `Hello, ${demoUser}!` : 'Sign in to your account'}</h2><p>{demoUser ? 'Manage orders, addresses and favourites' : 'Use quick demo access or sign in'}</p><button onClick={demoUser ? onLogout : onLogin}>{demoUser ? 'Log out' : 'Sign In'}</button></div><Utensils size={150} /></div>
      <div className="account-options">
        <button onClick={() => setSection(section === 'Orders' ? '' : 'Orders')}><ShoppingBag /><span><b>Orders</b><small>View your order history</small></span><b>›</b></button>
        <button onClick={() => setSection(section === 'Tracking' ? '' : 'Tracking')}><Navigation /><span><b>Track order</b><small>{latestOrder ? `Order #${latestOrder.id}` : 'No active orders'}</small></span><b>›</b></button>
        <button onClick={() => setSection(section === 'Budget' ? '' : 'Budget')}><BadgePercent /><span><b>Budget Planner</b><small>{metrics.remaining} remaining · {metrics.safePerDay}/day</small></span><b>›</b></button>
        <button onClick={() => setSection(section === 'Addresses' ? '' : 'Addresses')}><MapPin /><span><b>Addresses</b><small>Manage delivery locations</small></span><b>›</b></button>
        <button onClick={() => setSection(section === 'Favourites' ? '' : 'Favourites')}><Heart /><span><b>Favourites</b><small>{liked.length} saved restaurants</small></span><b>›</b></button>
        <button onClick={() => setSection(section === 'H2C' ? '' : 'H2C')}><LunchboxIcon /><span><b>Home 2 Campus</b><small>{(h2cBookings || []).filter(isActiveBooking).length} active lunchbox delivery · saved addresses &amp; savings</small></span><b>›</b></button>
      </div>
      {section === 'H2C' && (
        <div className="account-panel h2c-account-panel">
          <H2CProfilePanel
            profile={h2cProfile}
            bookings={h2cBookings || []}
            now={new Date()}
            onBookAgain={onH2CBookAgain}
            onTrack={onH2CTrack}
            onNewBooking={onH2CNew}
            onSaveProfile={onH2CSaveProfile}
            LocationModal={LocationModal}
          />
        </div>
      )}
      {section === 'Favourites' && <div className="account-panel"><h3>Saved favourites</h3>{liked.length ? <div className="restaurant-grid">{restaurants.filter(r => liked.includes(r.id)).map(r => <RestaurantCard key={r.id} r={r} onOpen={onOpen} liked={liked} toggleLike={() => {}} />)}</div> : <p>No favourites yet. Tap the heart on a restaurant to save it.</p>}</div>}
      {section === 'Budget' && (
        <div className="account-panel budget-planner-panel">
          <div className="budget-planner-heading"><div><small>BUDGET PLANNER</small><h3>{budget.period === 'weekly' ? 'Weekly' : 'Monthly'} food budget</h3></div><span className={`budget-status ${metrics.indicator}`}>{metrics.indicator === 'green' ? 'On track' : metrics.indicator === 'yellow' ? 'Watch spending' : 'Over budget'}</span></div>
          <div className="budget-metrics">
            <div><small>Total spending</small><b>₹{budget.spent}</b></div>
            <div><small>Remaining</small><b>₹{metrics.remaining}</b></div>
            <div><small>Days remaining</small><b>{metrics.daysRemaining}</b></div>
            <div><small>Safe to spend/day</small><b>₹{metrics.safePerDay}</b></div>
          </div>
          <div className="budget-progress"><span style={{ width: `${metrics.percentage}%` }} className={metrics.indicator}></span></div>
          <div className="budget-controls">
            <label><span>Budget period</span><select value={budget.period} onChange={event => setBudget(previous => ({ ...previous, period: event.target.value, periodStart: new Date().toISOString().slice(0, 10), spent: 0, history: [] }))}><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>
            <label><span>Budget amount</span><input type="number" min="100" value={budget.amount} onChange={event => setBudget(previous => ({ ...previous, amount: Math.max(Number(event.target.value), 0) }))} /></label>
          </div>
          <div className="budget-history">
            <h4>Spending history</h4>
            {budget.history?.length ? budget.history.slice(0, 6).map(entry => <div key={entry.id}><span><b>{entry.restaurant}</b><small>{entry.date}{entry.type === 'refund' ? ' · refund' : ''}</small></span><b className={entry.type === 'refund' ? 'budget-refund-amount' : ''}>{entry.type === 'refund' ? '+' : ''}₹{entry.amount}</b></div>) : <p>No spending recorded in this period.</p>}
          </div>
          <div className="budget-meals">
            <h4>Weekly meal plan (live menu)</h4>
            {mealPlan.length ? mealPlan.map(item => <div key={item.day}><span><b>{item.day}</b><small>{item.meal}</small></span><b>₹{item.cost}</b></div>) : <p>No menu items available right now.</p>}
          </div>
        </div>
      )}
      {section === 'Orders' && (
        <div className="account-panel order-history-panel">
          <div className="order-history-heading"><h3>Order history</h3><span>{orders.length} orders</span></div>
          {orders.length ? (
            <div className="order-history-list">
              {orders.map(order => (
                <article className="order-history-card" key={order.id}>
                  <div className="order-history-top">
                    <div><small>{order.date}</small><h4>{order.restaurant}</h4></div>
                    <span className={`order-status ${order.status === 'Preparing' ? 'preparing' : ''}`}>{order.status}</span>
                  </div>
                  <div className="order-history-items">{order.items.join(' · ')}</div>
                  <div className="order-history-bottom">
                    <span><b>₹{order.total}</b><small>{order.payment} payment</small></span>
                    <div><small>Order #{order.id}</small><div className="order-history-actions"><button onClick={() => setSection('Tracking')}>Track ›</button><button onClick={() => setSelectedOrder(order)}>View details ›</button></div></div>
                  </div>
                </article>
              ))}
            </div>
          ) : <p>You have no recent orders.</p>}
        </div>
      )}
      {section === 'Tracking' && (
        <div className="account-panel order-tracking-panel">
          {latestOrder ? (
            <>
              <div className="tracking-header">
                <div><small>LIVE ORDER TRACKING</small><h3>Order #{latestOrder.id}</h3></div>
                <span className="tracking-eta"><b>{etaMinutes} min</b><small>estimated delivery</small></span>
              </div>
              <div className="tracking-map" aria-label="Delivery tracking map">
                <div className="tracking-road road-one"></div>
                <div className="tracking-road road-two"></div>
                <div className="tracking-route"></div>
                <div className="tracking-marker restaurant-marker"><Utensils size={18} /></div>
                <div className={`tracking-marker rider-marker stage-${trackingStage}`}><Navigation size={18} /></div>
                <div className="tracking-marker home-marker"><MapPin size={18} /></div>
              </div>
              <div className="tracking-status-list">
                {[
                  ['Order confirmed', 'Restaurant received your order'],
                  ['Preparing food', latestOrder.restaurant],
                  ['Out for delivery', 'Delivery partner is on the way'],
                  ['Delivered', 'Enjoy your meal'],
                ].map(([title, detail], index) => {
                  const stage = index + 1
                  return (
                    <div className={`tracking-status ${stage < trackingStage ? 'completed' : ''} ${stage === trackingStage ? 'active' : ''}`} key={title}>
                      <span>{stage < trackingStage ? '✓' : stage}</span>
                      <div><b>{title}</b><small>{detail}</small></div>
                    </div>
                  )
                })}
              </div>
              <div className="tracking-order-summary">
                <div><small>Delivering to</small><b>{latestOrder.address || address?.main || 'Delivery address not set'}</b></div>
                <div><small>Payment</small><b>{latestOrder.payment} · ₹{latestOrder.total}</b></div>
              </div>
              <button className="tracking-support-button" onClick={() => setSelectedOrder(latestOrder)}>View order details</button>
            </>
          ) : (
            <div className="tracking-empty"><Navigation size={42} /><h3>No active order</h3><p>Place an order to start live tracking.</p></div>
          )}
        </div>
      )}
      {section === 'Addresses' && (
        <div className="account-panel">
          <h3>Saved addresses</h3>
          {address ? (
            <div className="address-row"><MapPin size={18} /><span><b>{address.label}</b><small>{address.line}, {address.main}, {address.detail}</small></span><button onClick={onEditAddress}>EDIT</button></div>
          ) : (
            <button className="add-address-button" onClick={onEditAddress}><Plus size={18} /> Add new address</button>
          )}
        </div>
      )}
      {selectedOrder && (
        <div className="overlay order-detail-overlay" onMouseDown={() => setSelectedOrder(null)}>
          <div className="order-detail-modal" onMouseDown={event => event.stopPropagation()}>
            <div className="order-detail-header">
              <div><small>ORDER DETAILS</small><h3>#{selectedOrder.id}</h3></div>
              <button onClick={() => setSelectedOrder(null)} aria-label="Close order details"><X size={20} /></button>
            </div>
            <div className="order-detail-status">
              <span className={`order-status ${selectedOrder.status === 'Preparing' ? 'preparing' : ''}`}>{selectedOrder.status}</span>
              <small>{selectedOrder.date}</small>
            </div>
            <div className="order-detail-section">
              <h4>{selectedOrder.restaurant}</h4>
              <div className="order-detail-items">
                {selectedOrder.items.map((item, index) => (
                  <div key={`${selectedOrder.id}-${item}-${index}`}><span>{item}</span><b>{selectedOrder.status === 'Preparing' ? 'Ordered' : 'Received'}</b></div>
                ))}
              </div>
            </div>
            <div className="order-detail-section">
              <h4>Delivery details</h4>
              <p><MapPin size={16} /> {selectedOrder.address || 'Delivery address not set'}</p>
              <p>Contact: Demo User · +91 98765 43210</p>
            </div>
            <div className="order-detail-section order-bill">
              <h4>Bill details</h4>
              <div><span>Item total</span><b>₹{Math.max(selectedOrder.total - 49, 0)}</b></div>
              <div><span>Delivery fee</span><b>₹49</b></div>
              <div className="order-bill-total"><span>Paid</span><b>₹{selectedOrder.total}</b></div>
              <div><span>Payment method</span><b>{selectedOrder.payment}</b></div>
            </div>
            <button className="order-detail-close" onClick={() => setSelectedOrder(null)}>Close details</button>
          </div>
        </div>
      )}
    </section>
  )
}

function RestaurantDetail({ restaurant, onBack, cart, addToCart, changeQty }) {
  const categoryMenu = menuItems.filter(item =>
    item.category === restaurant.category ||
    (item.popular && (restaurant.category === 'Biryani' || restaurant.category === 'North Indian' || restaurant.category === 'Chinese'))
  )
  const commonDishes = menuItems.filter(item =>
    item.category === 'Desserts' ||
    item.category === 'Coffee' ||
    item.category === 'Shakes'
  )
  const allRestaurantMenu = [...new Map([
    ...categoryMenu.slice(0, 10),
    ...commonDishes.slice(0, 6),
  ].map(item => [item.id, item])).values()]
  return (
    <section className="detail-page">
      <button className="back-button" onClick={onBack}><ArrowLeft size={18} /> Back</button>
      <div className="detail-header">
        <div><h1>{restaurant.name}</h1><p>{restaurant.cuisine}</p><p><MapPin size={14} /> Near you · {restaurant.time}</p><div className="detail-rating"><span><Star size={14} fill="currentColor" /> {restaurant.rating}</span><span><Clock3 size={14} /> {restaurant.time}</span><span>₹200 for two</span></div></div>
      </div>
      <div className="detail-offer"><BadgePercent size={20} /><div><b>{restaurant.offer}</b><span>Above ₹249</span></div></div>
      <div className="menu-heading"><h2>{restaurant.category} menu</h2><span>{allRestaurantMenu.length} items</span></div>
      <div className="menu-list">
        {allRestaurantMenu.map(item => {
          const inCart = cart.find(i => i.id === item.id)
          return (
            <article className="menu-item" key={item.id}>
              <div className="menu-info"><span className={`veg-mark ${item.veg ? 'green' : 'red'}`}></span>{item.popular && <small>★ Bestseller</small>}<h3>{item.name}</h3><b>₹{item.price}</b><p>{item.desc}</p></div>
              <div className="menu-image"><img src={item.image} alt={item.name} />{inCart ? <div className="qty-control"><button onClick={() => changeQty(item.id, -1)}><Minus size={14} /></button><span>{inCart.qty}</span><button onClick={() => changeQty(item.id, 1)}><Plus size={14} /></button></div> : <button className="add-button" onClick={() => addToCart(item, restaurant.name)}>ADD</button>}</div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function CartDrawer({ cart, total, onClose, changeQty, onCheckout, location, address, budget }) {
  const metrics = getBudgetMetrics(budget)
  const projectedSpend = total + 49
  const willOverspend = metrics.remaining < projectedSpend
  const cheapestAlternative = menuItems
    .filter(item => item.price <= Math.max(metrics.safePerDay, 100))
    .sort((a, b) => a.price - b.price)[0]
  return (
    <div className="overlay" onMouseDown={onClose}>
      <aside className="cart-drawer" onMouseDown={e => e.stopPropagation()}>
        <div className="drawer-header"><h2>Your Cart</h2><button onClick={onClose}><X size={20} /></button></div>
        {cart.length === 0 ? <div className="empty-cart"><ShoppingBag size={56} /><h3>Good food is waiting for you</h3><p>Your cart is empty. Add something delicious.</p><button onClick={onClose}>Browse restaurants</button></div> : <>
          <div className="cart-address"><Navigation size={18} /><div><b>Deliver to {address?.main || location.main}</b><span>{address ? `${address.label}: ${address.line}` : '123, 5th Cross Road'}</span></div><button onClick={() => { onClose(); document.querySelector('.location')?.click() }}>Change</button></div>
          <div className="cart-items">{cart.map(item => <div className="cart-item" key={item.id}><span className={`veg-mark ${item.veg ? 'green' : 'red'}`}></span><div><b>{item.name}</b><small>₹{item.price}</small></div><div className="qty-control"><button onClick={() => changeQty(item.id, -1)}><Minus size={14} /></button><span>{item.qty}</span><button onClick={() => changeQty(item.id, 1)}><Plus size={14} /></button></div></div>)}</div>
          <div className="bill"><div><span>Item Total</span><b>₹{total}</b></div><div><span>Delivery Fee</span><b>₹49</b></div><div className="grand-total"><span>To Pay</span><b>₹{total + 49}</b></div></div>
          {willOverspend && (
            <div className="budget-cart-warning">
              <div><b>⚠ Budget warning</b><span>This order may exceed your remaining budget of ₹{metrics.remaining}.</span></div>
              {cheapestAlternative && <p>Cheaper alternative: <b>{cheapestAlternative.name}</b> for ₹{cheapestAlternative.price}</p>}
              <button onClick={onCheckout}>Continue Anyway</button>
            </div>
          )}
          <button className="checkout" onClick={onCheckout}>Proceed to Checkout</button>
        </>}
      </aside>
    </div>
  )
}

function LoginModal({ onClose, onDemo }) {
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="login-modal demo-only-login" onMouseDown={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close login"><X size={20} /></button>
        <span className="login-brand">S</span>
        <h2>Demo login</h2>
        <p>Continue with the default demo account to use Swiggy.</p>
        <button type="button" className="demo-login-button" onClick={onDemo}>
          <span className="demo-avatar">D</span>
          <span><b>Continue as Demo User</b><small>Default demo account · no password needed</small></span>
          <b className="demo-arrow">›</b>
        </button>
        <div className="demo-login-note">
          <ShieldCheck size={16} />
          <span>Demo user login is the only sign-in option. No real account, email or phone verification is used.</span>
        </div>
        <small>By continuing, you agree to our Terms of Use & Privacy Policy</small>
      </div>
    </div>
  )
}

function AddressModal({ address, onClose, onSave, onChooseLocation }) {
  const [draft, setDraft] = useState(address || {
    label: '',
    line: '',
    main: 'Choose location',
    detail: 'Search or use the map',
    lat: null,
    lng: null,
  })
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="address-edit-modal" onMouseDown={event => event.stopPropagation()}>
        <div className="address-edit-header">
          <div><small>EDIT ADDRESS</small><h3>Delivery address</h3></div>
          <button onClick={onClose} aria-label="Close address editor"><X size={20} /></button>
        </div>
        <label><span>ADDRESS LABEL</span><input value={draft.label} onChange={event => setDraft({ ...draft, label: event.target.value })} placeholder="Home, Work, Other" /></label>
        <label><span>HOUSE / FLAT / FLOOR</span><input value={draft.line} onChange={event => setDraft({ ...draft, line: event.target.value })} placeholder="123, 5th Cross Road" /></label>
        <button type="button" className="address-location-button" onClick={onChooseLocation}>
          <span className="address-location-icon"><MapPin size={20} /></span>
          <span><b>{draft.main}</b><small>{draft.detail}</small></span>
          <span>Change ›</span>
        </button>
        <button className="address-save-button" disabled={!draft.label.trim() || !draft.line.trim()} onClick={() => onSave(draft)}>Save address</button>
      </div>
    </div>
  )
}

function LocationModal({ location, onClose, onSelect }) {
  const [query, setQuery] = useState('')
  const [locationStatus, setLocationStatus] = useState('')
  const [pinnedLocation, setPinnedLocation] = useState(null)
  const [pinnedPlace, setPinnedPlace] = useState(null)
  const [remoteLocations, setRemoteLocations] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [isResolvingPin, setIsResolvingPin] = useState(false)
  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const normalizedQuery = query.trim().toLowerCase()
  const staticLocations = locationOptions.filter(item =>
    item.main.toLowerCase().includes(normalizedQuery) ||
    item.detail.toLowerCase().includes(normalizedQuery)
  )
  const locations = [...staticLocations, ...remoteLocations].filter((item, index, list) =>
    list.findIndex(other =>
      other.main.toLowerCase() === item.main.toLowerCase() &&
      other.detail.toLowerCase() === item.detail.toLowerCase()
    ) === index
  )

  const formatRemoteLocation = (place) => {
    const address = place.address || {}
    const main = address.neighbourhood ||
      address.suburb ||
      address.hamlet ||
      address.village ||
      address.town ||
      address.city ||
      address.district ||
      address.state_district ||
      address.county ||
      place.name ||
      place.display_name?.split(',')[0] ||
      'Selected location'
    const detailParts = [
      address.city && address.city !== main ? address.city : '',
      address.state || '',
      address.country || 'India',
    ].filter(Boolean)
    return {
      main,
      detail: [...new Set(detailParts)].join(', '),
      lat: Number(place.lat),
      lng: Number(place.lon),
    }
  }

  useEffect(() => {
    if (query.trim().length < 2) {
      setRemoteLocations([])
      setIsSearching(false)
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setIsSearching(true)
      try {
        const params = new URLSearchParams({
          q: `${query.trim()}, India`,
          format: 'json',
          addressdetails: '1',
          countrycodes: 'in',
          limit: '12',
          'accept-language': 'en',
        })
        const response = await fetch(`/api/location?type=search&q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        if (!response.ok) throw new Error('Location search unavailable')
        const places = await response.json()
        setRemoteLocations(Array.isArray(places) ? places : [])
      } catch (error) {
        if (error.name !== 'AbortError') setRemoteLocations([])
      } finally {
        if (!controller.signal.aborted) setIsSearching(false)
      }
    }, 350)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  useEffect(() => {
    const leafletCssId = 'leaflet-map-css'
    if (!document.getElementById(leafletCssId)) {
      const css = document.createElement('link')
      css.id = leafletCssId
      css.rel = 'stylesheet'
      css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      document.head.appendChild(css)
    }

    const createMap = () => {
      if (!window.L || !mapContainerRef.current || mapRef.current) return
      const initialLat = location.lat || 20.5937
      const initialLng = location.lng || 78.9629
      const map = window.L.map(mapContainerRef.current).setView([initialLat, initialLng], location.lat ? 13 : 5)
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map)

      if (location.lat && location.lng) {
        markerRef.current = window.L.marker([location.lat, location.lng]).addTo(map)
      }

      map.on('click', (event) => {
        const { lat, lng } = event.latlng
        if (markerRef.current) {
          markerRef.current.setLatLng(event.latlng)
        } else {
          markerRef.current = window.L.marker(event.latlng).addTo(map)
        }
        setPinnedLocation({ lat, lng })
        setPinnedPlace(null)
        setLocationStatus(`Resolving pinned location: ${lat.toFixed(5)}, ${lng.toFixed(5)}...`)
        setIsResolvingPin(true)
        fetch(`/api/location?type=reverse&lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`)
          .then(response => response.ok ? response.json() : Promise.reject(new Error('Reverse geocoding unavailable')))
          .then(formatted => {
            if (!formatted?.main) throw new Error('Location name unavailable')
            setPinnedPlace(formatted)
            setLocationStatus(`${formatted.main}, ${formatted.detail}`)
          })
          .catch(() => setLocationStatus(`Pinned location: ${lat.toFixed(5)}, ${lng.toFixed(5)} — confirm to use exact coordinates`))
          .finally(() => setIsResolvingPin(false))
      })
      mapRef.current = map
    }

    if (window.L) {
      createMap()
    } else {
      const script = document.createElement('script')
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
      script.onload = createMap
      document.body.appendChild(script)
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
        markerRef.current = null
      }
    }
  }, [location.lat, location.lng])

  const confirmPinnedLocation = () => {
    if (!pinnedLocation) return
    if (pinnedPlace) {
      onSelect(pinnedPlace)
      return
    }

    const earthRadius = 6371
    const toRadians = value => value * Math.PI / 180
    const nearest = [...locationOptions].sort((a, b) => {
      const distance = (point) => {
        const latDiff = toRadians(point.lat - pinnedLocation.lat)
        const lngDiff = toRadians(point.lng - pinnedLocation.lng)
        const value = Math.sin(latDiff / 2) ** 2 +
          Math.cos(toRadians(pinnedLocation.lat)) * Math.cos(toRadians(point.lat)) *
          Math.sin(lngDiff / 2) ** 2
        return earthRadius * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))
      }
      return distance(a) - distance(b)
    })[0]
    onSelect({
      main: nearest.main,
      detail: `${nearest.detail} · Pinned`,
      lat: pinnedLocation.lat,
      lng: pinnedLocation.lng,
    })
  }

  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="location-modal" onMouseDown={e => e.stopPropagation()}>
        <div className="location-modal-header">
          <div><small>DELIVERY LOCATION</small><h2>Choose your location</h2></div>
          <button onClick={onClose} aria-label="Close location chooser"><X size={20} /></button>
        </div>
        <div className="location-search">
          <Search size={22} />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search for a city, state or locality" />
          {query && <button onClick={() => setQuery('')} aria-label="Clear location search"><X size={16} /></button>}
        </div>
        <div className="manual-map-section">
          <div className="manual-map-heading">
            <span><b>Choose on map</b><small>Tap anywhere to place the delivery pin</small></span>
            {pinnedLocation && <button onClick={confirmPinnedLocation} disabled={isResolvingPin}>{isResolvingPin ? 'Finding...' : 'Confirm pin'}</button>}
          </div>
          <div ref={mapContainerRef} className="manual-location-map" aria-label="Interactive map for choosing a delivery location"></div>
          {locationStatus && <p className="location-status">{locationStatus}</p>}
        </div>
        <div className="location-section-label">{query ? (isSearching ? 'Searching India...' : `${locations.length} locations found`) : 'Locations across India'}</div>
        <div className="location-list">
          {locations.length === 0 && (
            <p className="location-empty">No matching location found. Try searching by city or state.</p>
          )}
          {locations.map(item => (
            <button className={`location-option ${location.main === item.main ? 'selected' : ''}`} key={item.main} onClick={() => onSelect(item)}>
              <span className="location-pin"><MapPin size={18} /></span>
              <span className="location-text"><b>{item.main}</b><small>{item.detail}</small></span>
              {location.main === item.main && <span className="location-check">✓</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function CheckoutModal({ total, location, address, onClose, onPlace }) {
  const [payment, setPayment] = useState('Cash')
  const [couponInput, setCouponInput] = useState('')
  const [coupon, setCoupon] = useState('')
  const [couponStatus, setCouponStatus] = useState('')
  const availableCoupons = [
    { code: 'SWIGGY60', title: '60% OFF up to ₹120', detail: 'On orders above ₹249', min: 249, discount: Math.min(total * 0.6, 120) },
    { code: 'FLAT125', title: 'Flat ₹125 OFF', detail: 'On orders above ₹499', min: 499, discount: 125 },
    { code: 'FREEDEL', title: 'Free delivery', detail: 'Save ₹49 on delivery', min: 0, discount: 49 },
    { code: 'BOGO', title: 'Buy 1 Get 1', detail: 'On selected meals', min: 299, discount: Math.min(total * 0.5, 150) },
  ]
  const selectedCoupon = availableCoupons.find(item => item.code === coupon)
  const discount = selectedCoupon && total >= selectedCoupon.min ? selectedCoupon.discount : 0
  const applyCoupon = (code) => {
    const normalizedCode = code.trim().toUpperCase()
    const match = availableCoupons.find(item => item.code === normalizedCode)
    if (!match) {
      setCouponStatus('Invalid coupon code')
      setCoupon('')
      return
    }
    if (total < match.min) {
      setCouponStatus(`Add items worth ₹${match.min - total} more`)
      setCoupon('')
      return
    }
    setCoupon(match.code)
    setCouponInput(match.code)
    setCouponStatus(`${match.code} applied - you save ₹${Math.round(match.discount)}`)
  }
  const payable = Math.max(total + 49 - discount, 0)
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="checkout-modal" onMouseDown={event => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose}><X size={20} /></button>
        <h2>Checkout</h2>
        <div className="checkout-section"><h3>Delivery address</h3><p><MapPin size={16} /> {address?.line}, {address?.main}, {address?.detail}</p><button onClick={() => document.querySelector('.location')?.click()}>Change</button></div>
        <div className="checkout-section coupon-section">
          <h3>Apply coupon</h3>
          <div className="coupon-input-row"><BadgePercent size={20} /><input value={couponInput} onChange={event => setCouponInput(event.target.value.toUpperCase())} placeholder="Enter coupon code" /><button disabled={!couponInput.trim()} onClick={() => applyCoupon(couponInput)}>Apply</button></div>
          {couponStatus && <p className={`coupon-status ${coupon ? 'success' : ''}`}>{couponStatus}</p>}
          <div className="available-coupons">
            {availableCoupons.map(item => (
              (() => {
                const eligible = total >= item.min
                const remaining = Math.max(item.min - total, 0)
                return (
              <button
                key={item.code}
                className={`${couponInput === item.code ? 'selected' : ''} ${eligible ? '' : 'unavailable'}`}
                disabled={!eligible}
                onClick={() => {
                  if (!eligible) return
                  setCouponInput(item.code)
                  setCouponStatus(`${item.code} selected - tap Apply`)
                }}
              >
                <span><b>{item.code}</b><strong>{item.title}</strong><small>{item.detail}</small></span>
                <span>{coupon === item.code ? 'Applied ✓' : eligible ? (couponInput === item.code ? 'Selected' : 'Apply') : `Add ₹${remaining} more`}</span>
              </button>
                )
              })()
            ))}
          </div>
        </div>
        <div className="checkout-section"><h3>Payment</h3>{['Cash', 'UPI', 'Card'].map(method => <button key={method} className={`payment-option ${payment === method ? 'selected' : ''}`} onClick={() => setPayment(method)}><span>{method}</span>{payment === method && <b>✓</b>}</button>)}</div>
        {discount > 0 && <div className="coupon-savings"><span>Coupon discount</span><b>-₹{Math.round(discount)}</b></div>}
        <div className="checkout-total"><span>Amount payable</span><b>₹{Math.round(payable)}</b></div>
        <button className="place-order" onClick={() => onPlace(payment, coupon, discount)}>Place Order</button>
      </div>
    </div>
  )
}

const BB_STORAGE_KEYS = {
  activity: 'swiggy-bb-activity',
  mealPlan: 'swiggy-bb-meal-plan',
  recipes: 'swiggy-bb-recipes',
}

const RECIPE_CATEGORIES = [
  'Homemade', 'South Indian', 'North Indian', 'Biryani', 'Healthy', 'Chinese',
  'Pizza', 'Burger', 'Rolls', 'Desserts', 'Cake', 'Coffee', 'Shakes',
]

function loadJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

function saveJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // ignore storage quota errors
  }
}

function BudgetBuddy({ open, onToggle, cartTotal, budget, setBudget, cart, orders, menuItems, restaurants, h2cSummary, onOpenH2C }) {
  const [message, setMessage] = useState('')
  const [logoSpinning, setLogoSpinning] = useState(false)
  const [reply, setReply] = useState('Tell me your budget and I’ll help you find the best meal.')
  const [tab, setTab] = useState('Planner')
  const [conversation, setConversation] = useState([])
  const [loading, setLoading] = useState(false)
  const [chatError, setChatError] = useState('')

  // Persisted usage history (separate from budget.spent so spend math stays accurate)
  const [bbActivity, setBbActivity] = useState(() => {
    const saved = loadJsonStorage(BB_STORAGE_KEYS.activity, [])
    return Array.isArray(saved) ? saved : []
  })
  // Persisted 7-day meal plan overrides keyed by day name
  const [planOverrides, setPlanOverrides] = useState(() => {
    const saved = loadJsonStorage(BB_STORAGE_KEYS.mealPlan, {})
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}
  })
  // Persisted recipe CRUD state: custom recipes, edited live recipes, deleted live recipe IDs
  const [recipeState, setRecipeState] = useState(() => {
    const saved = loadJsonStorage(BB_STORAGE_KEYS.recipes, null)
    if (!saved || typeof saved !== 'object') return { custom: [], edited: {}, deleted: [] }
    return {
      custom: Array.isArray(saved.custom) ? saved.custom : [],
      edited: saved.edited && typeof saved.edited === 'object' ? saved.edited : {},
      deleted: Array.isArray(saved.deleted) ? saved.deleted : [],
    }
  })

  // Inline editing state
  const [editingDay, setEditingDay] = useState(null)
  const [planDraft, setPlanDraft] = useState({ meal: '', category: 'Homemade', cost: '' })
  const [recipeFormMode, setRecipeFormMode] = useState(null) // null | 'add' | recipeId
  const [recipeDraft, setRecipeDraft] = useState({ name: '', category: 'Homemade', price: '', veg: true, desc: '' })

  const recordActivity = (kind, action, detail) => {
    const entry = {
      id: `bb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      action,
      detail: String(detail || '').slice(0, 140),
      date: new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
    }
    setBbActivity(previous => {
      const next = [entry, ...previous].slice(0, 40)
      saveJsonStorage(BB_STORAGE_KEYS.activity, next)
      return next
    })
  }

  const metrics = getBudgetMetrics(budget)
  const baseMealPlan = buildMealPlan(menuItems, metrics)
  const mealPlan = baseMealPlan.map(item => {
    const override = planOverrides[item.day]
    if (!override) return item
    const cost = Math.max(0, Math.round(Number(override.cost) || 0))
    return {
      ...item,
      meal: override.meal,
      category: override.category || item.category,
      cost,
      withinDailyBudget: cost <= metrics.safePerDay,
      customized: true,
    }
  })
  const hasPlanEdits = Object.keys(planOverrides).length > 0

  const liveRecipePicks = buildRecipePicks(menuItems, metrics)
  const deletedRecipeIds = new Set(recipeState.deleted)
  const recipePicks = [
    ...recipeState.custom.map(item => ({ ...item, isCustom: true })),
    ...liveRecipePicks
      .filter(item => !deletedRecipeIds.has(item.id))
      .map(item => (recipeState.edited[item.id] ? { ...item, ...recipeState.edited[item.id], isEdited: true } : item)),
  ]
  const hasRecipeChanges = recipeState.custom.length > 0 || Object.keys(recipeState.edited).length > 0 || recipeState.deleted.length > 0

  const startEditPlan = item => {
    setEditingDay(item.day)
    setPlanDraft({ meal: item.meal, category: item.category, cost: String(item.cost) })
  }

  const saveEditPlan = day => {
    const meal = String(planDraft.meal || '').trim()
    if (!meal) return
    const category = String(planDraft.category || 'Homemade').trim()
    const cost = Math.max(0, Math.round(Number(planDraft.cost) || 0))
    setPlanOverrides(previous => {
      const next = { ...previous, [day]: { meal, category, cost } }
      saveJsonStorage(BB_STORAGE_KEYS.mealPlan, next)
      return next
    })
    recordActivity('plan', `Edited ${day} meal plan`, `${meal} · ${category} · ₹${cost}`)
    setEditingDay(null)
  }

  const resetMealPlan = () => {
    setPlanOverrides({})
    saveJsonStorage(BB_STORAGE_KEYS.mealPlan, {})
    setEditingDay(null)
    recordActivity('plan', 'Reset meal plan', 'Restored live menu 7-day picks')
  }

  const openAddRecipe = () => {
    setRecipeFormMode('add')
    setRecipeDraft({ name: '', category: 'Homemade', price: '', veg: true, desc: '' })
  }

  const openEditRecipe = item => {
    setRecipeFormMode(item.id)
    setRecipeDraft({
      name: item.name,
      category: item.category || 'Homemade',
      price: String(item.price ?? 0),
      veg: Boolean(item.veg),
      desc: item.desc || '',
    })
  }

  const saveRecipeForm = event => {
    event.preventDefault()
    const name = String(recipeDraft.name || '').trim()
    if (!name) return
    const cleaned = {
      name,
      category: String(recipeDraft.category || 'Homemade').trim(),
      price: Math.max(0, Math.round(Number(recipeDraft.price) || 0)),
      veg: Boolean(recipeDraft.veg),
      desc: String(recipeDraft.desc || '').trim() || 'Homemade recipe added in BudgetBuddy.',
    }
    if (recipeFormMode === 'add') {
      const newItem = { id: `custom-${Date.now()}`, ...cleaned, isCustom: true }
      setRecipeState(previous => {
        const next = { ...previous, custom: [newItem, ...previous.custom] }
        saveJsonStorage(BB_STORAGE_KEYS.recipes, next)
        return next
      })
      recordActivity('recipe', 'Added recipe', `${cleaned.name} · ₹${cleaned.price}`)
    } else {
      const targetId = recipeFormMode
      setRecipeState(previous => {
        const isCustom = previous.custom.some(item => item.id === targetId)
        const next = isCustom
          ? { ...previous, custom: previous.custom.map(item => (item.id === targetId ? { ...item, ...cleaned } : item)) }
          : { ...previous, edited: { ...previous.edited, [targetId]: cleaned } }
        saveJsonStorage(BB_STORAGE_KEYS.recipes, next)
        return next
      })
      recordActivity('recipe', 'Edited recipe', `${cleaned.name} · ₹${cleaned.price}`)
    }
    setRecipeFormMode(null)
  }

  const deleteRecipe = item => {
    setRecipeState(previous => {
      const isCustom = previous.custom.some(entry => entry.id === item.id)
      const nextEdited = { ...previous.edited }
      delete nextEdited[item.id]
      const next = isCustom
        ? { ...previous, custom: previous.custom.filter(entry => entry.id !== item.id) }
        : { ...previous, edited: nextEdited, deleted: [...new Set([...previous.deleted, item.id])] }
      saveJsonStorage(BB_STORAGE_KEYS.recipes, next)
      return next
    })
    if (recipeFormMode === item.id) setRecipeFormMode(null)
    recordActivity('recipe', 'Deleted recipe', `${item.name} · ₹${item.price}`)
  }

  const resetRecipes = () => {
    const fresh = { custom: [], edited: {}, deleted: [] }
    setRecipeState(fresh)
    saveJsonStorage(BB_STORAGE_KEYS.recipes, fresh)
    setRecipeFormMode(null)
    recordActivity('recipe', 'Reset recipes', 'Restored default live menu recipes')
  }

  const sendMessage = async (text) => {
    const input = text || message
    if (loading || !input.trim()) return
    setTab('Chat')
    setChatError('')
    setLoading(true)
    recordActivity('chat', 'Asked BudgetBuddy', input.trim())
    const nextConversation = [
      ...conversation,
      { role: 'user', content: input.trim() },
    ]
    setConversation(nextConversation)
    const answer = buildBuddyLocalReply(input, { menuItems, metrics, cart, cartTotal, mealPlan, h2cSummary })
    const liveMenu = sortMenuByPrice(menuItems).slice(0, 180)
    const deliveryFee = (cart || []).length ? DELIVERY_FEE : 0

    try {
      const cartWithTotals = {
        items: (cart || []).map(item => ({
          name: item.name,
          quantity: item.qty,
          unitPrice: item.price,
          lineTotal: item.price * item.qty,
          restaurant: item.restaurant || '',
        })),
        subtotal: Number(cartTotal) || 0,
        deliveryFee,
        estimatedTotal: (Number(cartTotal) || 0) + deliveryFee,
      }
      const context = {
        generatedAt: new Date().toISOString(),
        budget: {
          period: budget.period,
          amount: budget.amount,
          spent: budget.spent,
          remaining: metrics.remaining,
          daysRemaining: metrics.daysRemaining,
          safePerDay: metrics.safePerDay,
          nextPeriodStart: budget.periodStart,
          history: (budget.history || []).slice(0, 12),
        },
        cart: cartWithTotals,
        orders: (orders || []).filter(order => !demoOrderIds.has(order.id)).slice(0, 12),
        offers: BUDDY_OFFERS,
        deliveryFee,
        menu: liveMenu.map(item => ({
          name: item.name,
          category: item.category,
          price: item.price,
          vegetarian: item.veg,
          desc: item.desc,
        })),
        restaurants: (restaurants || []).slice(0, 40).map(restaurant => ({
          name: restaurant.name,
          category: restaurant.category,
          cuisine: restaurant.cuisine,
          rating: restaurant.rating,
          deliveryTime: restaurant.time,
          priceForOne: restaurant.price,
          offer: restaurant.offer,
        })),
        mealPlan: mealPlan.map(item => ({
          day: item.day,
          meal: item.meal,
          category: item.category,
          cost: item.cost,
          withinDailyBudget: item.withinDailyBudget,
          customized: Boolean(item.customized),
        })),
        savedRecipes: recipePicks.map(item => ({
          name: item.name,
          category: item.category,
          price: item.price,
          vegetarian: Boolean(item.veg),
          desc: item.desc,
        })),
        h2c: h2cSummary || null,
        preferences: {
          vegetarianOnly: false,
          hostelOrSharedOrder: input.toLowerCase().includes('pool') || input.toLowerCase().includes('hostel') || input.toLowerCase().includes('share'),
        },
      }
      const response = await fetch('/api/budget-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...nextConversation],
          context,
        }),
      })
      if (!response.ok) throw new Error('BudgetBuddy request failed')
      const data = await response.json()
      const aiReply = data.reply?.trim()
      if (!aiReply) throw new Error('BudgetBuddy returned no response')
      setReply(aiReply)
      setConversation([...nextConversation, { role: 'assistant', content: aiReply }])
    } catch {
      setChatError('BudgetBuddy is temporarily unavailable. Showing a budget-safe fallback.')
      setReply(answer)
      setConversation([...nextConversation, { role: 'assistant', content: answer }])
    } finally {
      setLoading(false)
      setMessage('')
    }
  }

  return (
    <>
      {open && (
        <aside className="budget-buddy-panel" aria-label="Swiggy BudgetBuddy">
          <div className="budget-buddy-header">
            <div className="budget-buddy-title"><img src="/budget-logo.png" alt="BudgetBuddy" /><div><b>BudgetBuddy</b><small>Smart saving assistant</small></div></div>
            <button onClick={onToggle} aria-label="Close BudgetBuddy"><X size={18} /></button>
          </div>
          <div className="budget-buddy-tabs">
            {['Planner', 'Chat', 'History', 'Plan', 'Recipes'].map(name => <button key={name} className={tab === name ? 'active' : ''} onClick={() => setTab(name)}>{name}</button>)}
          </div>
          <div className="budget-buddy-body">
            {tab === 'Planner' && (
              <div className="buddy-planner">
                <div className="buddy-period">
                  <button className={budget.period === 'weekly' ? 'active' : ''} onClick={() => { setBudget(previous => ({ ...previous, period: 'weekly', periodStart: new Date().toISOString().slice(0, 10), spent: 0, history: [] })); recordActivity('budget', 'Switched budget period', `Weekly · ₹${budget.amount}`) }}>Weekly</button>
                  <button className={budget.period === 'monthly' ? 'active' : ''} onClick={() => { setBudget(previous => ({ ...previous, period: 'monthly', periodStart: new Date().toISOString().slice(0, 10), spent: 0, history: [] })); recordActivity('budget', 'Switched budget period', `Monthly · ₹${budget.amount}`) }}>Monthly</button>
                </div>
                <label>Budget amount <div><span>₹</span><input type="number" min="100" value={budget.amount} onChange={event => { const amount = Math.max(Number(event.target.value), 0); setBudget(previous => ({ ...previous, amount })) }} onBlur={() => recordActivity('budget', 'Updated budget amount', `${budget.period} · ₹${budget.amount}`)} /></div></label>
                <div className="buddy-metrics">
                  <div><small>Total spent</small><b>₹{budget.spent}</b></div>
                  <div><small>Remaining</small><b className={metrics.indicator}>₹{metrics.remaining}</b></div>
                  <div><small>Days left</small><b>{metrics.daysRemaining}</b></div>
                  <div><small>Safe/day</small><b>₹{metrics.safePerDay}</b></div>
                </div>
                <div className="buddy-progress"><span className={metrics.indicator} style={{ width: `${metrics.percentage}%` }}></span></div>
              </div>
            )}
            {tab === 'Chat' && (
              <>
                {conversation.length > 0 ? (
                  <div className="buddy-conversation">
                    {conversation.slice(-8).map((item, index) => (
                      <div key={`${item.role}-${index}`} className={`buddy-turn ${item.role}`}>
                        {item.role === 'assistant' ? <BuddyMarkdown text={item.content} /> : item.content}
                      </div>
                    ))}
                    {loading && (
                      <div className="buddy-turn assistant buddy-turn-loading">
                        <span className="buddy-typing"><i></i><i></i><i></i></span>
                        <b>BudgetBuddy is checking live prices…</b>
                      </div>
                    )}
                  </div>
                ) : loading ? (
                  <div className="buddy-loading"><span></span><span></span><span></span><b>BudgetBuddy is thinking</b></div>
                ) : (
                  <div className="buddy-message"><BuddyMarkdown text={reply} /></div>
                )}
                {chatError && <div className="buddy-chat-error">{chatError}</div>}
                <div className="buddy-prompts">
                  <button onClick={() => sendMessage('Compare H2C lunchbox charges with restaurant meals and suggest the cheapest option')}>Compare H2C</button>
                  <button onClick={() => sendMessage('What affordable meals should I order?')}>Affordable meals</button>
                  <button onClick={() => sendMessage('Suggest a smart pooled lunchbox delivery to save money')}>Pool &amp; save</button>
                  <button onClick={() => sendMessage('Check my cart')}>My cart</button>
                  <button onClick={() => sendMessage('What coupons can I use?')}>Coupons</button>
                  <button className="buddy-h2c-cta" onClick={() => { if (onOpenH2C) onOpenH2C() }}><LunchboxIcon size={14} /> Bring My Lunch</button>
                </div>
              </>
            )}
            {tab === 'History' && (
              <div className="buddy-history">
                <div className="buddy-section-head">
                  <small>BudgetBuddy usage</small>
                  {bbActivity.length > 0 && <button type="button" className="buddy-mini-btn ghost" onClick={() => { setBbActivity([]); saveJsonStorage(BB_STORAGE_KEYS.activity, []) }}>Clear</button>}
                </div>
                {bbActivity.length ? bbActivity.slice(0, 20).map(entry => (
                  <div key={entry.id}>
                    <span>
                      <em className={`buddy-activity-pill ${entry.kind || 'chat'}`}>{entry.kind || 'chat'}</em>
                      <b>{entry.action}</b>
                      <small>{entry.detail ? `${entry.detail} · ` : ''}{entry.date}</small>
                    </span>
                  </div>
                )) : <small>No BudgetBuddy actions yet — use Chat, Planner, Plan, or Recipes to see what BB was used for.</small>}
                <div className="buddy-section-head" style={{ marginTop: 6 }}>
                  <small>Orders &amp; H2C spends</small>
                </div>
                {budget.history?.length ? budget.history.slice(0, 8).map(entry => <div key={entry.id}><span><b>{entry.restaurant}</b><small>{entry.date}{entry.type === 'refund' ? ' · refund' : ''}</small></span><b className={entry.type === 'refund' ? 'budget-refund-amount' : ''}>{entry.type === 'refund' ? '+' : ''}₹{entry.amount}</b></div>) : <small>No orders recorded in this budget period yet.</small>}
              </div>
            )}
            {tab === 'Plan' && (
              <div className="buddy-meal-plan">
                <div className="buddy-section-head">
                  <p className="buddy-plan-note">7-day plan · Total <b>₹{mealPlan.reduce((sum, item) => sum + item.cost, 0)}</b> · Safe/day ₹{metrics.safePerDay}</p>
                  {hasPlanEdits && <button type="button" className="buddy-mini-btn ghost" onClick={resetMealPlan}>Reset</button>}
                </div>
                {mealPlan.some(item => !item.withinDailyBudget) && (
                  <p className="buddy-plan-warning">One or more days exceed your safe-to-spend of ₹{metrics.safePerDay}/day. Click Edit on any day to customize.</p>
                )}
                <datalist id="buddy-menu-suggestions">
                  {sortMenuByPrice(menuItems).slice(0, 60).map(item => <option key={item.id} value={item.name} />)}
                </datalist>
                {mealPlan.map(item => (
                  editingDay === item.day ? (
                    <form key={item.day} className="buddy-plan-edit" onSubmit={event => { event.preventDefault(); saveEditPlan(item.day) }}>
                      <b>Edit {item.day}</b>
                      <label>Meal
                        <input list="buddy-menu-suggestions" value={planDraft.meal} onChange={event => {
                          const value = event.target.value
                          const matched = menuItems.find(m => m.name.toLowerCase() === value.trim().toLowerCase())
                          setPlanDraft(prev => matched ? { meal: matched.name, category: matched.category, cost: String(Math.round(matched.price)) } : { ...prev, meal: value })
                        }} placeholder="Enter meal name" required />
                      </label>
                      <div className="buddy-form-row">
                        <label>Category
                          <select value={planDraft.category} onChange={event => setPlanDraft(prev => ({ ...prev, category: event.target.value }))}>
                            {RECIPE_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                          </select>
                        </label>
                        <label>Cost (₹)
                          <input type="number" min="0" value={planDraft.cost} onChange={event => setPlanDraft(prev => ({ ...prev, cost: event.target.value }))} required />
                        </label>
                      </div>
                      <div className="buddy-form-actions">
                        <button type="button" className="buddy-mini-btn ghost" onClick={() => setEditingDay(null)}>Cancel</button>
                        <button type="submit" className="buddy-mini-btn primary">Save</button>
                      </div>
                    </form>
                  ) : (
                    <div key={item.day} className={`buddy-plan-row ${item.withinDailyBudget ? '' : 'over-budget'}`}>
                      <span>
                        <b>{item.day}{item.customized && <em className="buddy-recipe-tag">Edited</em>}</b>
                        <small>{item.meal} · {item.category}</small>
                      </span>
                      <div className="buddy-plan-right">
                        <b>₹{item.cost}</b>
                        <button type="button" className="buddy-mini-btn" onClick={() => startEditPlan(item)}>Edit</button>
                      </div>
                    </div>
                  )
                ))}
              </div>
            )}
            {tab === 'Recipes' && (
              <div>
                <div className="buddy-recipes-toolbar">
                  <button type="button" className="buddy-mini-btn primary" onClick={openAddRecipe}>+ Add recipe</button>
                  {hasRecipeChanges && <button type="button" className="buddy-mini-btn ghost" onClick={resetRecipes}>Reset defaults</button>}
                </div>
                {recipeFormMode && (
                  <form className="buddy-recipe-form" style={{ marginBottom: 8 }} onSubmit={saveRecipeForm}>
                    <b>{recipeFormMode === 'add' ? 'Add new recipe' : 'Edit recipe'}</b>
                    <label>Recipe name
                      <input value={recipeDraft.name} onChange={event => setRecipeDraft(prev => ({ ...prev, name: event.target.value }))} placeholder="e.g. Hostel Egg Fried Rice" required />
                    </label>
                    <div className="buddy-form-row">
                      <label>Category
                        <select value={recipeDraft.category} onChange={event => setRecipeDraft(prev => ({ ...prev, category: event.target.value }))}>
                          {RECIPE_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                        </select>
                      </label>
                      <label>Price (₹)
                        <input type="number" min="0" value={recipeDraft.price} onChange={event => setRecipeDraft(prev => ({ ...prev, price: event.target.value }))} placeholder="80" required />
                      </label>
                    </div>
                    <label>Type
                      <select value={recipeDraft.veg ? 'veg' : 'nonveg'} onChange={event => setRecipeDraft(prev => ({ ...prev, veg: event.target.value === 'veg' }))}>
                        <option value="veg">Veg</option>
                        <option value="nonveg">Non-veg</option>
                      </select>
                    </label>
                    <label>Description / steps
                      <textarea value={recipeDraft.desc} onChange={event => setRecipeDraft(prev => ({ ...prev, desc: event.target.value }))} placeholder="Ingredients or quick steps..." />
                    </label>
                    <div className="buddy-form-actions">
                      <button type="button" className="buddy-mini-btn ghost" onClick={() => setRecipeFormMode(null)}>Cancel</button>
                      <button type="submit" className="buddy-mini-btn primary">Save</button>
                    </div>
                  </form>
                )}
                <div className="buddy-recipes">
                  {recipePicks.length ? recipePicks.map(item => (
                    <article key={item.id}>
                      <div className="buddy-recipe-head">
                        <div>
                          <small>{item.category} · {item.veg ? 'Veg' : 'Non-veg'}{item.isCustom && <em className="buddy-recipe-tag">Custom</em>}{item.isEdited && <em className="buddy-recipe-tag">Edited</em>}</small>
                          <b>{item.name}</b>
                        </div>
                        <div className="buddy-recipe-actions">
                          <button type="button" className="buddy-mini-btn" onClick={() => openEditRecipe(item)}>Edit</button>
                          <button type="button" className="buddy-mini-btn danger" onClick={() => deleteRecipe(item)}>Delete</button>
                        </div>
                      </div>
                      <span>₹{item.price}</span>
                      <details>
                        <summary>Dish details</summary>
                        <p><b>Description:</b> {item.desc}</p>
                        <p><b>{item.isCustom ? 'Estimated cost:' : 'Live menu price:'}</b> ₹{item.price}</p>
                      </details>
                    </article>
                  )) : <p>No recipes yet. Click &ldquo;+ Add recipe&rdquo; to create one.</p>}
                </div>
              </div>
            )}
          </div>
          <div className="budget-buddy-input">
            <input value={message} onChange={event => setMessage(event.target.value)} onKeyDown={event => event.key === 'Enter' && sendMessage()} placeholder="Ask for a deal..." />
            <button disabled={loading} onClick={() => sendMessage()} aria-label="Send message">{loading ? '...' : '→'}</button>
          </div>
        </aside>
      )}
      <button
        className={`budget-buddy-fab ${open ? 'open' : ''}`}
        onClick={() => {
          setLogoSpinning(true)
          window.setTimeout(() => setLogoSpinning(false), 650)
          onToggle()
        }}
        aria-label={open ? 'Close Swiggy BudgetBuddy' : 'Open Swiggy BudgetBuddy'}
        title="Swiggy BudgetBuddy"
      >
        <img className={`budget-buddy-logo ${logoSpinning ? 'spinning' : ''}`} src="/budget-logo.png" alt="" aria-hidden="true" />
      </button>
    </>
  )
}

function OrderModal({ onClose, onTrack }) {
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="order-modal" onMouseDown={event => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close order confirmation"><X size={20} /></button>
        <div className="order-check">✓</div>
        <h2>Order placed!</h2>
        <p>Your food is being prepared.</p>
        <div className="order-progress"><span className="done"></span><span></span><span></span></div>
        <div className="progress-labels"><b>Confirmed</b><span>Preparing</span><span>On the way</span></div>
        <button className="place-order" onClick={onTrack}>Track Order</button>
      </div>
    </div>
  )
}

export default App
