// Shapes of the data that the Flask API sends and receives.

/** One seat on a flight. */
export interface Seat {
  /** Running number of the seat inside the flight. */
  seat_id: number;
  /** Seat label such as "4C" (row number + letter). */
  seat_number: string;
  /** Cabin the seat belongs to. */
  class: 'business' | 'economy';
  /** Whether the seat is still free or already taken. */
  status: 'available' | 'booked';
}

/** A passenger review of a flight. */
export interface Review {
  /** Unique id of the review. */
  review_id: string;
  /** Id of the user who wrote it. */
  user_id: string;
  /** Name shown next to the review. */
  user_name: string;
  /** Star rating from 1 to 5. */
  rating: number;
  /** The written comment. */
  comment: string;
  /** When the review was written (UTC time from the API). */
  created_at: string;
}

/** A flight as returned by GET /flights. */
export interface Flight {
  /** MongoDB id of the flight. */
  _id: string;
  /** Id of the airline that operates it. */
  airline_id: string;
  /** Public flight code, e.g. "QR101". */
  flight_number: string;
  /** City the flight leaves from. */
  departure_city: string;
  /** City the flight lands in. */
  arrival_city: string;
  /** Departure date and time (UTC). */
  departure_time: string;
  /** Arrival date and time (UTC). */
  arrival_time: string;
  /** Price of one seat. */
  ticket_price: number;
  /** Current state of the flight. */
  status: 'scheduled' | 'delayed' | 'cancelled';
  /** How many seats can still be booked. */
  available_seats: number;
  /** Full seat list (only sent by GET /flights/<id>). */
  seats?: Seat[];
  /** Reviews of the flight (only on the detail call). */
  reviews?: Review[];
}

/** An airport as returned by GET /airports. */
export interface Airport {
  /** MongoDB id of the airport. */
  _id: string;
  /** Three-letter airport code, e.g. "LHR". */
  iata_code: string;
  /** Full airport name. */
  name: string;
  /** City the airport serves. */
  city: string;
  /** Country of the airport. */
  country: string;
  /** GeoJSON point: coordinates are [longitude, latitude]. */
  location?: { type: string; coordinates: [number, number] };
  /** Only present in "airports near me" results. */
  distance_km?: number;
}

/** Every list endpoint in the API answers in this paged shape. */
export interface Page<T> {
  page: number;
  page_size: number;
  total: number;
  results: T[];
}

/** Query-string filters accepted by GET /flights. */
export interface FlightFilters {
  /** Departure city. */
  from?: string;
  /** Arrival city. */
  to?: string;
  /** Departure date (YYYY-MM-DD). */
  date?: string;
  /** Lowest ticket price wanted. */
  min_price?: string;
  /** Highest ticket price wanted. */
  max_price?: string;
  /** Hide flights with no free seats. */
  available_only?: boolean;
  /** Field to sort the list by. */
  sort?: 'price' | 'departure';
  /** Sort direction. */
  order?: 'asc' | 'desc';
}

/** What POST /login sends back. */
export interface LoginResponse {
  /** The JWT used in the Authorization header. */
  token: string;
  /** Whether the user is a passenger or an admin. */
  role: 'passenger' | 'admin';
}

/** A booking, as returned by GET /reservations (flight and payment are joined in). */
export interface Reservation {
  /** MongoDB id of the booking. */
  _id: string;
  /** Id of the user who booked. */
  user_id: string;
  /** Id of the booked flight. */
  flight_id: string;
  /** Seat label, e.g. "4C". */
  seat_number: string;
  /** When the booking was made (UTC). */
  booking_date: string;
  /** State of the booking. */
  status: 'confirmed' | 'cancelled' | 'completed';
  /** Price charged for the seat. */
  amount: number;
  /** Summary of the flight (joined in by the API). */
  flight?: {
    flight_number: string;
    departure_city: string;
    arrival_city: string;
    departure_time: string;
    arrival_time: string;
    status: string;
  };
  /** Payment details, if the booking has been paid for. */
  payment?: {
    payment_status: 'paid' | 'pending' | 'refunded';
    method: string;
    payment_date: string;
  };
}

/** The ways a booking can be paid for. */
export type PaymentMethod = 'card' | 'paypal' | 'bank_transfer';

/** An airline, used in the admin flight form. */
export interface Airline {
  /** MongoDB id of the airline. */
  _id: string;
  /** Short airline code. */
  airline_code: string;
  /** Full airline name. */
  airline_name: string;
}

/** Answer of GET /flights/<id>/reviews. */
export interface ReviewList {
  /** Number of reviews returned. */
  count: number;
  /** Average star rating, or null if there are none. */
  average_rating: number | null;
  /** The reviews themselves. */
  reviews: Review[];
}

// ---- admin analytics (GET /analytics/...) ----
/** Report: bookings per month and the busiest routes (admin only). */
export interface BookingTrends {
  /** One row per month with totals and cancellation rate. */
  bookings_per_month: {
    month: string;
    total: number;
    confirmed: number;
    cancelled: number;
    cancellation_rate_percent: number;
  }[];
  /** Routes with the most bookings. */
  top_routes: { from: string; to: string; bookings: number }[];
}

/** Report: money received, by airline and by payment status (admin only). */
export interface RevenueReport {
  /** Sum of all paid payments. */
  total_paid: number;
  /** Revenue split per airline. */
  by_airline: { airline: string; payments: number; revenue: number; average_payment: number }[];
  /** Counts and totals per payment status. */
  by_payment_status: { payment_status: string; count: number; total: number }[];
}

/** Report: how full the flights are (admin only). */
export interface OccupancyReport {
  /** Occupancy of each flight. */
  flights: {
    flight_number: string;
    departure_city: string;
    arrival_city: string;
    total_seats: number;
    booked_seats: number;
    occupancy_percent: number;
  }[];
  /** Average occupancy per airline. */
  airlines: { airline: string; flights: number; average_occupancy_percent: number }[];
}
