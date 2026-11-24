import { Division, District, Upazila } from "@/types";

export const BANGLADESH_DIVISIONS: Division[] = [
  { id: "dhaka", nameEn: "Dhaka", nameBn: "ঢাকা" },
  { id: "chattogram", nameEn: "Chattogram", nameBn: "চট্টগ্রাম" },
  { id: "rajshahi", nameEn: "Rajshahi", nameBn: "রাজশাহী" },
  { id: "khulna", nameEn: "Khulna", nameBn: "খুলনা" },
  { id: "barishal", nameEn: "Barishal", nameBn: "বরিশাল" },
  { id: "sylhet", nameEn: "Sylhet", nameBn: "সিলেট" },
  { id: "rangpur", nameEn: "Rangpur", nameBn: "রংপুর" },
  { id: "mymensingh", nameEn: "Mymensingh", nameBn: "ময়মনসিংহ" },
];

export const BANGLADESH_DISTRICTS: District[] = [
  // Dhaka Division
  { id: "dhaka-city", divisionId: "dhaka", nameEn: "Dhaka (City)", nameBn: "ঢাকা (সিটি)", isDhakaCity: true },
  { id: "dhaka-suburb", divisionId: "dhaka", nameEn: "Dhaka Suburbs (Savar/Keraniganj)", nameBn: "ঢাকা শহরতলি (সাভার/কেরানীগঞ্জ)", isDhakaCity: false },
  { id: "gazipur", divisionId: "dhaka", nameEn: "Gazipur", nameBn: "গাজীপুর", isDhakaCity: false },
  { id: "narayanganj", divisionId: "dhaka", nameEn: "Narayanganj", nameBn: "নারায়ণগঞ্জ", isDhakaCity: false },
  { id: "tangail", divisionId: "dhaka", nameEn: "Tangail", nameBn: "টাঙ্গাইল", isDhakaCity: false },
  { id: "faridpur", divisionId: "dhaka", nameEn: "Faridpur", nameBn: "ফরিদপুর", isDhakaCity: false },
  { id: "manikganj", divisionId: "dhaka", nameEn: "Manikganj", nameBn: "মানিকগঞ্জ", isDhakaCity: false },
  { id: "munshiganj", divisionId: "dhaka", nameEn: "Munshiganj", nameBn: "মুন্সীগঞ্জ", isDhakaCity: false },
  { id: "narsingdi", divisionId: "dhaka", nameEn: "Narsingdi", nameBn: "নরসিংদী", isDhakaCity: false },
  { id: "gopalganj", divisionId: "dhaka", nameEn: "Gopalganj", nameBn: "গোপালগঞ্জ", isDhakaCity: false },
  { id: "madaripur", divisionId: "dhaka", nameEn: "Madaripur", nameBn: "মাদারীপুর", isDhakaCity: false },
  { id: "rajbari", divisionId: "dhaka", nameEn: "Rajbari", nameBn: "রাজবাড়ী", isDhakaCity: false },
  { id: "shariatpur", divisionId: "dhaka", nameEn: "Shariatpur", nameBn: "শরীয়তপুর", isDhakaCity: false },
  { id: "kishoreganj", divisionId: "dhaka", nameEn: "Kishoreganj", nameBn: "কিশোরগঞ্জ", isDhakaCity: false },

  // Chattogram Division
  { id: "chattogram-dist", divisionId: "chattogram", nameEn: "Chattogram", nameBn: "চট্টগ্রাম", isDhakaCity: false },
  { id: "coxs-bazar", divisionId: "chattogram", nameEn: "Cox's Bazar", nameBn: "কক্সবাজার", isDhakaCity: false },
  { id: "cumilla", divisionId: "chattogram", nameEn: "Cumilla", nameBn: "কুমিল্লা", isDhakaCity: false },
  { id: "feni", divisionId: "chattogram", nameEn: "Feni", nameBn: "ফেনী", isDhakaCity: false },
  { id: "brahmanbaria", divisionId: "chattogram", nameEn: "Brahmanbaria", nameBn: "ব্রাহ্মণবাড়িয়া", isDhakaCity: false },
  { id: "noakhali", divisionId: "chattogram", nameEn: "Noakhali", nameBn: "নোয়াখালী", isDhakaCity: false },
  { id: "chandpur", divisionId: "chattogram", nameEn: "Chandpur", nameBn: "চাঁদপুর", isDhakaCity: false },
  { id: "lakshmipur", divisionId: "chattogram", nameEn: "Lakshmipur", nameBn: "লক্ষ্মীপুর", isDhakaCity: false },
  { id: "rangamati", divisionId: "chattogram", nameEn: "Rangamati", nameBn: "রাঙ্গামাটি", isDhakaCity: false },
  { id: "khagrachhari", divisionId: "chattogram", nameEn: "Khagrachhari", nameBn: "খাগড়াছড়ি", isDhakaCity: false },
  { id: "bandarban", divisionId: "chattogram", nameEn: "Bandarban", nameBn: "বান্দরবান", isDhakaCity: false },

  // Sylhet Division
  { id: "sylhet-dist", divisionId: "sylhet", nameEn: "Sylhet", nameBn: "সিলেট", isDhakaCity: false },
  { id: "moulvibazar", divisionId: "sylhet", nameEn: "Moulvibazar", nameBn: "মৌলভীবাজার", isDhakaCity: false },
  { id: "habiganj", divisionId: "sylhet", nameEn: "Habiganj", nameBn: "হবিগঞ্জ", isDhakaCity: false },
  { id: "sunamganj", divisionId: "sylhet", nameEn: "Sunamganj", nameBn: "সুনামগঞ্জ", isDhakaCity: false },

  // Rajshahi Division
  { id: "rajshahi-dist", divisionId: "rajshahi", nameEn: "Rajshahi", nameBn: "রাজশাহী", isDhakaCity: false },
  { id: "bogura", divisionId: "rajshahi", nameEn: "Bogura", nameBn: "বগুড়া", isDhakaCity: false },
  { id: "pabna", divisionId: "rajshahi", nameEn: "Pabna", nameBn: "পাবনা", isDhakaCity: false },
  { id: "sirajganj", divisionId: "rajshahi", nameEn: "Sirajganj", nameBn: "সিরাজগঞ্জ", isDhakaCity: false },
  { id: "naogaon", divisionId: "rajshahi", nameEn: "Naogaon", nameBn: "নওগাঁ", isDhakaCity: false },
  { id: "natore", divisionId: "rajshahi", nameEn: "Natore", nameBn: "নাটোর", isDhakaCity: false },
  { id: "chapai-nawabganj", divisionId: "rajshahi", nameEn: "Chapai Nawabganj", nameBn: "চাঁপাইনবাবগঞ্জ", isDhakaCity: false },
  { id: "joypurhat", divisionId: "rajshahi", nameEn: "Joypurhat", nameBn: "জয়পুরহাট", isDhakaCity: false },

  // Khulna Division
  { id: "khulna-dist", divisionId: "khulna", nameEn: "Khulna", nameBn: "খুলনা", isDhakaCity: false },
  { id: "jashore", divisionId: "khulna", nameEn: "Jashore", nameBn: "যশোর", isDhakaCity: false },
  { id: "kushtia", divisionId: "khulna", nameEn: "Kushtia", nameBn: "কুষ্টিয়া", isDhakaCity: false },
  { id: "satkhira", divisionId: "khulna", nameEn: "Satkhira", nameBn: "সাতক্ষীরা", isDhakaCity: false },
  { id: "bagerhat", divisionId: "khulna", nameEn: "Bagerhat", nameBn: "বাগেরহাট", isDhakaCity: false },
  { id: "chuadanga", divisionId: "khulna", nameEn: "Chuadanga", nameBn: "চুয়াডাঙ্গা", isDhakaCity: false },
  { id: "jhenaidah", divisionId: "khulna", nameEn: "Jhenaidah", nameBn: "ঝিনাইদহ", isDhakaCity: false },
  { id: "magura", divisionId: "khulna", nameEn: "Magura", nameBn: "মাগুরা", isDhakaCity: false },
  { id: "meherpur", divisionId: "khulna", nameEn: "Meherpur", nameBn: "মেহেরপুর", isDhakaCity: false },
  { id: "narail", divisionId: "khulna", nameEn: "Narail", nameBn: "নড়াইল", isDhakaCity: false },

  // Barishal Division
  { id: "barishal-dist", divisionId: "barishal", nameEn: "Barishal", nameBn: "বরিশাল", isDhakaCity: false },
  { id: "patuakhali", divisionId: "barishal", nameEn: "Patuakhali", nameBn: "পটুয়াখালী", isDhakaCity: false },
  { id: "bhola", divisionId: "barishal", nameEn: "Bhola", nameBn: "ভোলা", isDhakaCity: false },
  { id: "pirojpur", divisionId: "barishal", nameEn: "Pirojpur", nameBn: "পিরোজপুর", isDhakaCity: false },
  { id: "barguna", divisionId: "barishal", nameEn: "Barguna", nameBn: "বরগুনা", isDhakaCity: false },
  { id: "jhalokati", divisionId: "barishal", nameEn: "Jhalokati", nameBn: "ঝালকাঠি", isDhakaCity: false },

  // Rangpur Division
  { id: "rangpur-dist", divisionId: "rangpur", nameEn: "Rangpur", nameBn: "রংপুর", isDhakaCity: false },
  { id: "dinajpur", divisionId: "rangpur", nameEn: "Dinajpur", nameBn: "দিনাজপুর", isDhakaCity: false },
  { id: "kurigram", divisionId: "rangpur", nameEn: "Kurigram", nameBn: "কুড়িগ্রাম", isDhakaCity: false },
  { id: "gaibandha", divisionId: "rangpur", nameEn: "Gaibandha", nameBn: "গাইবান্ধা", isDhakaCity: false },
  { id: "nilphamari", divisionId: "rangpur", nameEn: "Nilphamari", nameBn: "নীলফামারী", isDhakaCity: false },
  { id: "panchagarh", divisionId: "rangpur", nameEn: "Panchagarh", nameBn: "পঞ্চগড়", isDhakaCity: false },
  { id: "thakurgaon", divisionId: "rangpur", nameEn: "Thakurgaon", nameBn: "ঠাকুরগাঁও", isDhakaCity: false },
  { id: "lalmonirhat", divisionId: "rangpur", nameEn: "Lalmonirhat", nameBn: "লালমনিরহাট", isDhakaCity: false },

  // Mymensingh Division
  { id: "mymensingh-dist", divisionId: "mymensingh", nameEn: "Mymensingh", nameBn: "ময়মনসিংহ", isDhakaCity: false },
  { id: "jamalpur", divisionId: "mymensingh", nameEn: "Jamalpur", nameBn: "জামালপুর", isDhakaCity: false },
  { id: "netrokona", divisionId: "mymensingh", nameEn: "Netrokona", nameBn: "নেত্রকোণা", isDhakaCity: false },
  { id: "sherpur", divisionId: "mymensingh", nameEn: "Sherpur", nameBn: "শেরপুর", isDhakaCity: false },
];

export const BANGLADESH_UPAZILAS: Upazila[] = [
  // Dhaka City Thanas
  { id: "dhanmondi", districtId: "dhaka-city", nameEn: "Dhanmondi", nameBn: "ধানমন্ডি" },
  { id: "gulshan", districtId: "dhaka-city", nameEn: "Gulshan", nameBn: "গুলশান" },
  { id: "banani", districtId: "dhaka-city", nameEn: "Banani", nameBn: "বনানী" },
  { id: "uttara", districtId: "dhaka-city", nameEn: "Uttara", nameBn: "উত্তরা" },
  { id: "mirpur", districtId: "dhaka-city", nameEn: "Mirpur", nameBn: "মিরপুর" },
  { id: "mohammadpur", districtId: "dhaka-city", nameEn: "Mohammadpur", nameBn: "মোহাম্মদপুর" },
  { id: "motijheel", districtId: "dhaka-city", nameEn: "Motijheel", nameBn: "মতিঝিল" },
  { id: "badda", districtId: "dhaka-city", nameEn: "Badda", nameBn: "বাড্ডা" },
  { id: "khilgaon", districtId: "dhaka-city", nameEn: "Khilgaon", nameBn: "খিলগাঁও" },
  { id: "lalbagh", districtId: "dhaka-city", nameEn: "Lalbagh", nameBn: "লালবাগ" },
  { id: "rampura", districtId: "dhaka-city", nameEn: "Rampura", nameBn: "রামপুরা" },
  { id: "shyamoli", districtId: "dhaka-city", nameEn: "Shyamoli", nameBn: "শ্যামলী" },
  { id: "jatrabari", districtId: "dhaka-city", nameEn: "Jatrabari", nameBn: "যাত্রাবাড়ী" },

  // Dhaka Suburbs
  { id: "savar", districtId: "dhaka-suburb", nameEn: "Savar", nameBn: "সাভার" },
  { id: "keraniganj", districtId: "dhaka-suburb", nameEn: "Keraniganj", nameBn: "কেরানীগঞ্জ" },
  { id: "dhamrai", districtId: "dhaka-suburb", nameEn: "Dhamrai", nameBn: "ধামরাই" },

  // Gazipur
  { id: "gazipur-sadar", districtId: "gazipur", nameEn: "Gazipur Sadar", nameBn: "গাজীপুর সদর" },
  { id: "tongi", districtId: "gazipur", nameEn: "Tongi", nameBn: "টঙ্গী" },
  { id: "kaliakair", districtId: "gazipur", nameEn: "Kaliakair", nameBn: "কালিয়াকৈর" },
  { id: "sreepur", districtId: "gazipur", nameEn: "Sreepur", nameBn: "শ্রীপুর" },

  // Narayanganj
  { id: "narayanganj-sadar", districtId: "narayanganj", nameEn: "Narayanganj Sadar", nameBn: "নারায়ণগঞ্জ সদর" },
  { id: "rupganj", districtId: "narayanganj", nameEn: "Rupganj", nameBn: "রূপগঞ্জ" },
  { id: "sonargaon", districtId: "narayanganj", nameEn: "Sonargaon", nameBn: "সোনারগাঁও" },

  // Chattogram
  { id: "panchlaish", districtId: "chattogram-dist", nameEn: "Panchlaish", nameBn: "পাঁচলাইশ" },
  { id: "kotwali-ctg", districtId: "chattogram-dist", nameEn: "Kotwali", nameBn: "কোতোয়ালী" },
  { id: "agrabad", districtId: "chattogram-dist", nameEn: "Agrabad", nameBn: "আগ্রাবাদ" },
  { id: "hathazari", districtId: "chattogram-dist", nameEn: "Hathazari", nameBn: "হাটহাজারী" },
  { id: "chittagong-sadar", districtId: "chattogram-dist", nameEn: "Chattogram Sadar", nameBn: "চট্টগ্রাম সদর" },

  // Sylhet
  { id: "sylhet-sadar", districtId: "sylhet-dist", nameEn: "Sylhet Sadar", nameBn: "সিলেট সদর" },
  { id: "golapganj", districtId: "sylhet-dist", nameEn: "Golapganj", nameBn: "গোলাপগঞ্জ" },
  { id: "beanibazar", districtId: "sylhet-dist", nameEn: "Beanibazar", nameBn: "বিয়ানীবাজার" },

  // Rajshahi
  { id: "boalia", districtId: "rajshahi-dist", nameEn: "Boalia", nameBn: "বোয়ালিয়া" },
  { id: "rajpara", districtId: "rajshahi-dist", nameEn: "Rajpara", nameBn: "রাজপাড়া" },
  { id: "paba", districtId: "rajshahi-dist", nameEn: "Paba", nameBn: "পবা" },

  // Bogura
  { id: "bogura-sadar", districtId: "bogura", nameEn: "Bogura Sadar", nameBn: "বগুড়া সদর" },
  { id: "shajahanpur", districtId: "bogura", nameEn: "Shajahanpur", nameBn: "শাজাহানপুর" },
  { id: "sherpur-bogura", districtId: "bogura", nameEn: "Sherpur", nameBn: "শেরপুর" },

  // Khulna
  { id: "khulna-sadar", districtId: "khulna-dist", nameEn: "Khulna Sadar", nameBn: "খুলনা সদর" },
  { id: "sonadanga", districtId: "khulna-dist", nameEn: "Sonadanga", nameBn: "সোনাডাঙ্গা" },
  { id: "daulatpur", districtId: "khulna-dist", nameEn: "Daulatpur", nameBn: "দৌলতপুর" },

  // Barishal
  { id: "barishal-sadar", districtId: "barishal-dist", nameEn: "Barishal Sadar", nameBn: "বরিশাল সদর" },
  { id: "bakerganj", districtId: "barishal-dist", nameEn: "Bakerganj", nameBn: "বাকেরগঞ্জ" },

  // Rangpur
  { id: "rangpur-sadar", districtId: "rangpur-dist", nameEn: "Rangpur Sadar", nameBn: "রংপুর সদর" },
  { id: "pirgachha", districtId: "rangpur-dist", nameEn: "Pirgachha", nameBn: "পীরগাছা" },

  // Mymensingh
  { id: "mymensingh-sadar", districtId: "mymensingh-dist", nameEn: "Mymensingh Sadar", nameBn: "ময়মনসিংহ সদর" },
  { id: "muktagachha", districtId: "mymensingh-dist", nameEn: "Muktagachha", nameBn: "মুক্তাগাছা" },
];

export function getDistrictsByDivision(divisionId: string): District[] {
  return BANGLADESH_DISTRICTS.filter((d) => d.divisionId === divisionId);
}

export function getUpazilasByDistrict(districtId: string): Upazila[] {
  const upazilas = BANGLADESH_UPAZILAS.filter((u) => u.districtId === districtId);
  if (upazilas.length > 0) return upazilas;
  // Fallback default Sadar upazila if specific list is not populated
  return [{ id: `${districtId}-sadar`, districtId, nameEn: "Sadar / Central Area", nameBn: "সদর / প্রধান এলাকা" }];
}

export function calculateDeliveryFee(districtId: string): number {
  const district = BANGLADESH_DISTRICTS.find((d) => d.id === districtId);
  if (district && district.isDhakaCity) {
    return 60; // ৳60 Inside Dhaka City
  }
  return 120; // ৳120 Outside Dhaka / Suburbs
}
