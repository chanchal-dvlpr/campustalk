const fs = require("fs");
const path = require("path");

// 1. All 36 States & Union Territories of India
const states = [
  { name: "Andhra Pradesh", code: "AP" },
  { name: "Arunachal Pradesh", code: "AR" },
  { name: "Assam", code: "AS" },
  { name: "Bihar", code: "BR" },
  { name: "Chhattisgarh", code: "CG" },
  { name: "Goa", code: "GA" },
  { name: "Gujarat", code: "GJ" },
  { name: "Haryana", code: "HR" },
  { name: "Himachal Pradesh", code: "HP" },
  { name: "Jharkhand", code: "JH" },
  { name: "Karnataka", code: "KA" },
  { name: "Kerala", code: "KL" },
  { name: "Madhya Pradesh", code: "MP" },
  { name: "Maharashtra", code: "MH" },
  { name: "Manipur", code: "MN" },
  { name: "Meghalaya", code: "ML" },
  { name: "Mizoram", code: "MZ" },
  { name: "Nagaland", code: "NL" },
  { name: "Odisha", code: "OD" },
  { name: "Punjab", code: "PB" },
  { name: "Rajasthan", code: "RJ" },
  { name: "Sikkim", code: "SK" },
  { name: "Tamil Nadu", code: "TN" },
  { name: "Telangana", code: "TG" },
  { name: "Tripura", code: "TR" },
  { name: "Uttar Pradesh", code: "UP" },
  { name: "Uttarakhand", code: "UK" },
  { name: "West Bengal", code: "WB" },
  { name: "Andaman and Nicobar Islands", code: "AN" },
  { name: "Chandigarh", code: "CH" },
  { name: "Dadra and Nagar Haveli and Daman and Diu", code: "DN" },
  { name: "Delhi", code: "DL" },
  { name: "Jammu and Kashmir", code: "JK" },
  { name: "Ladakh", code: "LA" },
  { name: "Lakshadweep", code: "LD" },
  { name: "Puducherry", code: "PY" }
];

// 2. Official Districts mapped by State Code
const districtsByState = {
  AP: ["Anantapur", "Chittoor", "East Godavari", "Guntur", "Krishna", "Kurnool", "Prakasam", "Srikakulam", "Sri Potti Sriramulu Nellore", "Visakhapatnam", "Vizianagaram", "West Godavari", "YSR Kadapa"],
  AR: ["Anjaw", "Changlang", "Dibang Valley", "East Kameng", "East Siang", "Kamle", "Kra Daadi", "Kurung Kumey", "Lepa Rada", "Lohit", "Longding", "Lower Dibang Valley", "Lower Siang", "Lower Subansiri", "Namsai", "Pakke Kessang", "Papum Pare", "Shi Yomi", "Siang", "Tawang", "Tirap", "Upper Siang", "Upper Subansiri", "West Kameng", "West Siang"],
  AS: ["Baksa", "Barpeta", "Biswanath", "Bongaigaon", "Cachar", "Charaideo", "Chirang", "Darrang", "Dhemaji", "Dhubri", "Dibrugarh", "Dima Hasao", "Goalpara", "Golaghat", "Hailakandi", "Hojai", "Jorhat", "Kamrup", "Kamrup Metropolitan", "Karbi Anglong", "Karimganj", "Kokrajhar", "Lakhimpur", "Majuli", "Morigaon", "Nagaon", "Nalbari", "Sivasagar", "Sonitpur", "South Salmara-Mankachar", "Tinsukia", "Udalguri", "West Karbi Anglong"],
  BR: ["Araria", "Arwal", "Aurangabad", "Banka", "Begusarai", "Bhagalpur", "Bhojpur", "Buxar", "Darbhanga", "East Champaran", "Gaya", "Gopalganj", "Jamui", "Jehanabad", "Kaimur", "Katihar", "Khagaria", "Kishanganj", "Lakhisarai", "Madhepura", "Madhubani", "Munger", "Muzaffarpur", "Nalanda", "Nawada", "Patna", "Purnia", "Rohtas", "Saharsa", "Samastipur", "Saran", "Sheikhpura", "Sheohar", "Sitamarhi", "Siwan", "Supaul", "Vaishali", "West Champaran"],
  CG: ["Balod", "Baloda Bazar", "Balrampur", "Bastar", "Bemetara", "Bijapur", "Bilaspur", "Dantewada", "Dhamtari", "Durg", "Gariaband", "Gaurela-Pendra-Marwahi", "Janjgir-Champa", "Jashpur", "Kabirdham", "Kanker", "Kondagaon", "Korba", "Koriya", "Mahasamund", "Mungeli", "Narayanpur", "Raigarh", "Raipur", "Rajnandgaon", "Sukma", "Surajpur", "Surguja"],
  GA: ["North Goa", "South Goa"],
  GJ: ["Ahmedabad", "Amreli", "Anand", "Aravalli", "Banaskantha", "Bharuch", "Bhavnagar", "Botad", "Dahod", "Dang", "Devbhumi Dwarka", "Gandhinagar", "Gir Somnath", "Jamnagar", "Junagadh", "Kheda", "Kutch", "Mahisagar", "Mehsana", "Morbi", "Narmada", "Navsari", "Panchmahal", "Patan", "Porbandar", "Rajkot", "Sabarkantha", "Surat", "Surendranagar", "Tapi", "Vadodara", "Valsad"],
  HR: ["Ambala", "Bhiwani", "Charkhi Dadri", "Faridabad", "Fatehabad", "Gurugram", "Hisar", "Jhajjar", "Jind", "Kaithal", "Karnal", "Kurukshetra", "Mahendragarh", "Nuh", "Palwal", "Panchkula", "Panipat", "Rewari", "Rohtak", "Sirsa", "Sonipat", "Yamunanagar"],
  HP: ["Bilaspur", "Chamba", "Hamirpur", "Kangra", "Kinnaur", "Kullu", "Lahaul and Spiti", "Mandi", "Shimla", "Sirmaur", "Solan", "Una"],
  JH: ["Bokaro", "Chatra", "Deoghar", "Dhanbad", "Dumka", "East Singhbhum", "Garhwa", "Giridih", "Godda", "Gumla", "Hazaribagh", "Jamtara", "Khunti", "Koderma", "Latehar", "Lohardaga", "Pakur", "Palamu", "Ramgarh", "Ranchi", "Sahibganj", "Seraikela Kharsawan", "Simdega", "West Singhbhum"],
  KA: ["Bagalkot", "Ballari", "Belagavi", "Bengaluru Rural", "Bengaluru Urban", "Bidar", "Chamarajanagar", "Chikkaballapur", "Chikkamagaluru", "Chitradurga", "Dakshina Kannada", "Davanagere", "Dharwad", "Gadag", "Hassan", "Haveri", "Kalaburagi", "Kodagu", "Kolar", "Koppal", "Mandya", "Mysuru", "Raichur", "Ramanagara", "Shivamogga", "Tumakuru", "Udupi", "Uttara Kannada", "Vijayapura", "Yadgir"],
  KL: ["Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam", "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta", "Thiruvananthapuram", "Trissur", "Wayanad"],
  MP: ["Agar Malwa", "Alirajpur", "Anuppur", "Ashoknagar", "Balaghat", "Barwani", "Betul", "Bhind", "Bhopal", "Burhanpur", "Chhatarpur", "Chhindwara", "Damoh", "Datia", "Dewas", "Dhar", "Dindori", "Guna", "Gwalior", "Harda", "Hoshangabad", "Indore", "Jabalpur", "Jhabua", "Katni", "Khandwa", "Khargone", "Mandla", "Mandsaur", "Morena", "Narsinghpur", "Neemuch", "Panna", "Raisen", "Rajgarh", "Ratlam", "Rewa", "Sagar", "Satna", "Sehore", "Seoni", "Shahdol", "Shajapur", "Sheopur", "Shivpuri", "Sidhi", "Singrauli", "Tikamgarh", "Ujjain", "Umaria", "Vidisha"],
  MH: ["Ahmednagar", "Akola", "Amravati", "Aurangabad", "Beed", "Bhandara", "Buldhana", "Chandrapur", "Dhule", "Gadchiroli", "Gondia", "Hingoli", "Jalgaon", "Jalna", "Kolhapur", "Latur", "Mumbai City", "Mumbai Suburban", "Nagpur", "Nanded", "Nandurbar", "Nashik", "Osmanabad", "Palghar", "Parbhani", "Pune", "Raigad", "Ratnagiri", "Sangli", "Satara", "Sindhudurg", "Solapur", "Thane", "Wardha", "Washim", "Yavatmal"],
  MN: ["Bishnupur", "Chandel", "Churachandpur", "Imphal East", "Imphal West", "Jiribam", "Kakching", "Kamjong", "Kangpokpi", "Noney", "Pherzawl", "Senapati", "Tamenglong", "Tengnoupal", "Ukhrul"],
  ML: ["East Garo Hills", "East Jaintia Hills", "East Khasi Hills", "North Garo Hills", "Ri Bhoi", "South Garo Hills", "South West Garo Hills", "South West Khasi Hills", "West Garo Hills", "West Jaintia Hills", "West Khasi Hills"],
  MZ: ["Aizawl", "Champhai", "Hnahthial", "Khawzawl", "Kolasib", "Lawngtlai", "Lunglei", "Mamit", "Saiha", "Saitual", "Serchhip"],
  NL: ["Dimapur", "Kiphire", "Kohima", "Longleng", "Mokokchung", "Mon", "Noklak", "Peren", "Phek", "Tuensang", "Wokha", "Zunheboto"],
  OD: ["Angul", "Balangir", "Balasore", "Bargarh", "Bhadrak", "Baudh", "Cuttack", "Deogarh", "Dhenkanal", "Gajapati", "Ganjapur", "Jagatsinghpur", "Jajpur", "Jharsuguda", "Kalahandi", "Kandhamal", "Kendrapara", "Kendujhar", "Khordha", "Koraput", "Malkangiri", "Mayurbhanj", "Nabarangpur", "Nayagarh", "Nuapada", "Puri", "Rayagada", "Sambalpur", "Subarnapur", "Sundargarh"],
  PB: ["Amritsar", "Barnala", "Bathinda", "Faridkot", "Fatehgarh Sahib", "Fazilka", "Ferozepur", "Gurdaspur", "Hoshiarpur", "Jalandhar", "Kapurthala", "Ludhiana", "Malerkotla", "Mansa", "Moga", "Muktsar", "Pathankot", "Patiala", "Rupnagar", "Sahibzada Ajit Singh Nagar", "Sangrur", "Shahid Bhagat Singh Nagar", "Tarn Taran"],
  RJ: ["Ajmer", "Alwar", "Banswara", "Baran", "Barmer", "Bharatpur", "Bhilwara", "Bikaner", "Bundi", "Chittorgarh", "Churu", "Dausa", "Dholpur", "Dungarpur", "Hanumangarh", "Jaipur", "Jaisalmer", "Jalore", "Jhalawar", "Jhunjhunu", "Jodhpur", "Karauli", "Kota", "Nagaur", "Pali", "Pratapgarh", "Rajsamand", "Sawai Madhopur", "Sikar", "Sirohi", "Sri Ganganagar", "Tonk", "Udaipur"],
  SK: ["East Sikkim", "North Sikkim", "South Sikkim", "West Sikkim"],
  TN: ["Ariyalur", "Chengalpattu", "Chennai", "Coimbatore", "Cuddalore", "Dharmapuri", "Dindigul", "Erode", "Kallakurichi", "Kanchipuram", "Kanyakumari", "Karur", "Krishnagiri", "Madurai", "Mayiladuthurai", "Nagapattinam", "Namakkal", "Nilgiris", "Perambalur", "Pudukkottai", "Ramanathapuram", "Ranipet", "Salem", "Sivaganga", "Tenkasi", "Thanjavur", "Theni", "Thoothukudi", "Tiruchirappalli", "Tirunelveli", "Tirupathur", "Tiruppur", "Tuvallur", "Tiruvannamalai", "Tiruvarur", "Vellore", "Viluppur", "Virudhunagar"],
  TG: ["Adilabad", "Bhadradri Kothagudem", "Hyderabad", "Jagtial", "Jangaon", "Jayashankar Bhupalpally", "Jogulamba Gadwal", "Kamareddy", "Karimnagar", "Khammam", "Kumuram Bheem", "Mahabubabad", "Mahabubnagar", "Mancherial", "Medak", "Medchal-Malkajgiri", "Mulugu", "Nagarkurnool", "Nalgonda", "Narayanpet", "Nirmal", "Nizamabad", "Peddapalli", "Rajanna Sircilla", "Rangareddy", "Sangareddy", "Siddipet", "Suryapet", "Vikarabad", "Wanaparthy", "Warangal Rural", "Warangal Urban", "Yadadri Bhuvanagiri"],
  TR: ["Dhalai", "Gomati", "Khowai", "North Tripura", "Sepahijala", "South Tripura", "Unakoti", "West Tripura"],
  UP: ["Agra", "Aligarh", "Prayagraj", "Ambedkar Nagar", "Amethi", "Amroha", "Auraiya", "Azamgarh", "Baghpat", "Bahraich", "Ballia", "Balrampur", "Banda", "Barabanki", "Bareilly", "Basti", "Bhadohi", "Bijnor", "Budaun", "Bulandshahr", "Chandauli", "Chitrakoot", "Deoria", "Etah", "Etawah", "Ayodhya", "Farrukhabad", "Fatehpur", "Firozabad", "Gautam Buddha Nagar", "Ghaziabad", "Ghazipur", "Gonda", "Gorakhpur", "Hamirpur", "Hapur", "Hardoi", "Hathras", "Jalaun", "Jaunpur", "Jhansi", "Kannauj", "Kanpur Dehat", "Kanpur Nagar", "Kasganj", "Kaushambi", "Kushinagar", "Lakhimpur Kheri", "Lalitpur", "Lucknow", "Maharajganj", "Mahoba", "Mainpuri", "Mathura", "Mau", "Meerut", "Mirzapur", "Moradabad", "Muzaffarnagar", "Pilibhit", "Pratapgarh", "Raebareli", "Rampur", "Saharanpur", "Sambhal", "Sant Kabir Nagar", "Shahjahanpur", "Shamli", "Shravasti", "Siddharthnagar", "Sitapur", "Sonbhadra", "Sultanpur", "Unnao", "Varanasi"],
  UK: ["Almora", "Bageshwar", "Chamoli", "Champawat", "Dehradun", "Haridwar", "Nainital", "Pauri Garhwal", "Pithoragarh", "Rudraprayag", "Tehri Garhwal", "Udham Singh Nagar", "Uttarkashi"],
  WB: ["Alipurduar", "Bankura", "Birbhum", "Cooch Behar", "Dakshin Dinajpur", "Darjeeling", "Hooghly", "Howrah", "Jalpaiguri", "Jhargram", "Kalimpong", "Kolkata", "Malda", "Murshidabad", "Nadia", "North 24 Parganas", "Paschim Bardhaman", "Paschim Medinipur", "Purba Bardhaman", "Purba Medinipur", "Purulia", "South 24 Parganas", "Uttar Dinajpur"],
  AN: ["Nicobar", "North and Middle Andaman", "South Andaman"],
  CH: ["Chandigarh"],
  DN: ["Dadra and Nagar Haveli", "Daman", "Diu"],
  DL: ["Central Delhi", "East Delhi", "New Delhi", "North Delhi", "North East Delhi", "North West Delhi", "Shahdara", "South Delhi", "South East Delhi", "South West Delhi", "West Delhi"],
  JK: ["Anantnag", "Bandipora", "Baramulla", "Budgam", "Doda", "Ganderbal", "Jammu", "Kathua", "Kishtwar", "Kulgam", "Kupwara", "Mambu", "Poonch", "Pulwama", "Rajouri", "Ramban", "Reasi", "Samba", "Shopian", "Srinagar", "Udhampur"],
  LA: ["Kargil", "Leh"],
  LD: ["Lakshadweep"],
  PY: ["Karaikal", "Mahe", "Puducherry", "Yanam"]
};

// 3. Official Premier Indian Academic Institutions
const premierColleges = [
  // IITs
  { name: "IIT Madras", stateCode: "TN", districtName: "Chennai" },
  { name: "IIT Delhi", stateCode: "DL", districtName: "New Delhi" },
  { name: "IIT Bombay", stateCode: "MH", districtName: "Mumbai Suburban" },
  { name: "IIT Kanpur", stateCode: "UP", districtName: "Kanpur Nagar" },
  { name: "IIT Kharagpur", stateCode: "WB", districtName: "Paschim Medinipur" },
  { name: "IIT Roorkee", stateCode: "UK", districtName: "Haridwar" },
  { name: "IIT Guwahati", stateCode: "AS", districtName: "Kamrup" },
  { name: "IIT Hyderabad", stateCode: "TG", districtName: "Sangareddy" },
  { name: "IIT BHU", stateCode: "UP", districtName: "Varanasi" },
  { name: "IIT Indore", stateCode: "MP", districtName: "Indore" },
  { name: "IIT Dhanbad", stateCode: "JH", districtName: "Dhanbad" },
  { name: "IIT Bhubaneswar", stateCode: "OD", districtName: "Khordha" },
  { name: "IIT Gandhinagar", stateCode: "GJ", districtName: "Gandhinagar" },
  { name: "IIT Ropar", stateCode: "PB", districtName: "Rupnagar" },
  { name: "IIT Patna", stateCode: "BR", districtName: "Patna" },
  { name: "IIT Mandi", stateCode: "HP", districtName: "Mandi" },
  { name: "IIT Jodhpur", stateCode: "RJ", districtName: "Jodhpur" },
  { name: "IIT Tirupati", stateCode: "AP", districtName: "Chittoor" },
  { name: "IIT Bhilai", stateCode: "CG", districtName: "Raipur" },
  { name: "IIT Goa", stateCode: "GA", districtName: "South Goa" },
  { name: "IIT Jammu", stateCode: "JK", districtName: "Jammu" },
  { name: "IIT Dharwad", stateCode: "KA", districtName: "Dharwad" },
  { name: "IIT Palakkad", stateCode: "KL", districtName: "Palakkad" },

  // NITs
  { name: "NIT Trichy", stateCode: "TN", districtName: "Tiruchirappalli" },
  { name: "NIT Karnataka", stateCode: "KA", districtName: "Dakshina Kannada" },
  { name: "NIT Rourkela", stateCode: "OD", districtName: "Sundargarh" },
  { name: "NIT Warangal", stateCode: "TG", districtName: "Warangal Urban" },
  { name: "NIT Calicut", stateCode: "KL", districtName: "Kozhikode" },
  { name: "VNIT Nagpur", stateCode: "MH", districtName: "Nagpur" },
  { name: "MNIT Jaipur", stateCode: "RJ", districtName: "Jaipur" },
  { name: "MNNIT Allahabad", stateCode: "UP", districtName: "Prayagraj" },
  { name: "MANIT Bhopal", stateCode: "MP", districtName: "Bhopal" },
  { name: "SVNIT Surat", stateCode: "GJ", districtName: "Surat" },
  { name: "NIT Kurukshetra", stateCode: "HR", districtName: "Kurukshetra" },
  { name: "NIT Silchar", stateCode: "AS", districtName: "Cachar" },
  { name: "NIT Durgapur", stateCode: "WB", districtName: "Paschim Bardhaman" },
  { name: "NIT Jamshedpur", stateCode: "JH", districtName: "East Singhbhum" },
  { name: "NIT Patna", stateCode: "BR", districtName: "Patna" },
  { name: "NIT Raipur", stateCode: "CG", districtName: "Raipur" },
  { name: "NIT Jalandhar", stateCode: "PB", districtName: "Jalandhar" },
  { name: "NIT Hamirpur", stateCode: "HP", districtName: "Hamirpur" },
  { name: "NIT Srinagar", stateCode: "JK", districtName: "Srinagar" },
  { name: "NIT Goa", stateCode: "GA", districtName: "South Goa" },
  { name: "NIT Puducherry", stateCode: "PY", districtName: "Karaikal" },
  { name: "NIT Uttarakhand", stateCode: "UK", districtName: "Pauri Garhwal" },
  { name: "NIT Manipur", stateCode: "MN", districtName: "Imphal West" },
  { name: "NIT Mizoram", stateCode: "MZ", districtName: "Aizawl" },
  { name: "NIT Nagaland", stateCode: "NL", districtName: "Dimapur" },
  { name: "NIT Sikkim", stateCode: "SK", districtName: "South Sikkim" },
  { name: "NIT Arunachal Pradesh", stateCode: "AR", districtName: "Papum Pare" },
  { name: "NIT Meghalaya", stateCode: "ML", districtName: "East Khasi Hills" },
  { name: "NIT Agartala", stateCode: "TR", districtName: "West Tripura" },
  { name: "NIT Delhi", stateCode: "DL", districtName: "North West Delhi" },
  { name: "NIT Andhra Pradesh", stateCode: "AP", districtName: "West Godavari" },

  // IIITs
  { name: "IIIT Allahabad", stateCode: "UP", districtName: "Prayagraj" },
  { name: "IIIT Gwalior", stateCode: "MP", districtName: "Gwalior" },
  { name: "IIIT Jabalpur", stateCode: "MP", districtName: "Jabalpur" },
  { name: "IIIT Kancheepuram", stateCode: "TN", districtName: "Chengalpattu" },
  { name: "IIIT Hyderabad", stateCode: "TG", districtName: "Hyderabad" },
  { name: "IIIT Bangalore", stateCode: "KA", districtName: "Bengaluru Urban" },
  { name: "IIIT Delhi", stateCode: "DL", districtName: "South Delhi" },
  { name: "IIIT Pune", stateCode: "MH", districtName: "Pune" },
  { name: "IIIT Lucknow", stateCode: "UP", districtName: "Lucknow" },

  // AIIMS & Medical
  { name: "AIIMS Delhi", stateCode: "DL", districtName: "South Delhi" },
  { name: "AIIMS Bhopal", stateCode: "MP", districtName: "Bhopal" },
  { name: "AIIMS Bhubaneswar", stateCode: "OD", districtName: "Khordha" },
  { name: "AIIMS Patna", stateCode: "BR", districtName: "Patna" },
  { name: "AIIMS Jodhpur", stateCode: "RJ", districtName: "Jodhpur" },
  { name: "AIIMS Raipur", stateCode: "CG", districtName: "Raipur" },
  { name: "AIIMS Rishikesh", stateCode: "UK", districtName: "Dehradun" },
  { name: "King George's Medical University", stateCode: "UP", districtName: "Lucknow" },
  { name: "Christian Medical College Vellore", stateCode: "TN", districtName: "Vellore" },

  // Central Universities
  { name: "Delhi University", stateCode: "DL", districtName: "New Delhi" },
  { name: "Jawaharlal Nehru University", stateCode: "DL", districtName: "South Delhi" },
  { name: "Banaras Hindu University", stateCode: "UP", districtName: "Varanasi" },
  { name: "Aligarh Muslim University", stateCode: "UP", districtName: "Aligarh" },
  { name: "University of Hyderabad", stateCode: "TG", districtName: "Hyderabad" },

  // State Universities & Premier Gov Colleges
  { name: "College of Engineering Pune", stateCode: "MH", districtName: "Pune" },
  { name: "Veermata Jijabai Technological Institute", stateCode: "MH", districtName: "Mumbai City" },
  { name: "Jadavpur University", stateCode: "WB", districtName: "Kolkata" },
  { name: "Anna University", stateCode: "TN", districtName: "Chennai" },
  { name: "BITS Pilani", stateCode: "RJ", districtName: "Jhunjhunu" },
  { name: "BITS Pilani Goa Campus", stateCode: "GA", districtName: "South Goa" },
  { name: "BITS Pilani Hyderabad Campus", stateCode: "TG", districtName: "Hyderabad" },
  { name: "DTU Delhi", stateCode: "DL", districtName: "North West Delhi" },
  { name: "NSUT Delhi", stateCode: "DL", districtName: "South West Delhi" },
  { name: "VIT Vellore", stateCode: "TN", districtName: "Vellore" },
  { name: "SRM Institute of Science and Technology", stateCode: "TN", districtName: "Chengalpattu" },
  { name: "PSG College of Technology", stateCode: "TN", districtName: "Coimbatore" },
  { name: "RV College of Engineering", stateCode: "KA", districtName: "Bengaluru Urban" },
  { name: "PES University", stateCode: "KA", districtName: "Bengaluru Urban" },
  { name: "Government Engineering College Thrissur", stateCode: "KL", districtName: "Trissur" },
  { name: "College of Engineering Trivandrum", stateCode: "KL", districtName: "Thiruvananthapuram" },
  { name: "Harcourt Butler Technical University", stateCode: "UP", districtName: "Kanpur Nagar" },
  { name: "Madan Mohan Malaviya University of Technology", stateCode: "UP", districtName: "Gorakhpur" },
  { name: "LD College of Engineering", stateCode: "GJ", districtName: "Ahmedabad" },
  { name: "JEC Jabalpur", stateCode: "MP", districtName: "Jabalpur" },
  { name: "SGSITS Indore", stateCode: "MP", districtName: "Indore" },
  { name: "Birla Institute of Technology Mesra", stateCode: "JH", districtName: "Ranchi" },
  { name: "Government College of Engineering Karad", stateCode: "MH", districtName: "Satara" },
  
  // Government Polytechnic Colleges (Seeding major district ones)
  { name: "Government Polytechnic Mumbai", stateCode: "MH", districtName: "Mumbai City" },
  { name: "Government Polytechnic Pune", stateCode: "MH", districtName: "Pune" },
  { name: "Government Polytechnic Patna 7", stateCode: "BR", districtName: "Patna" },
  { name: "Government Polytechnic Lucknow", stateCode: "UP", districtName: "Lucknow" }
];

function generate() {
  const seedDir = path.resolve(__dirname, "../seed");
  
  if (!fs.existsSync(seedDir)) {
    fs.mkdirSync(seedDir, { recursive: true });
  }

  // 1. Output States
  fs.writeFileSync(
    path.join(seedDir, "states.json"),
    JSON.stringify(states, null, 2),
    "utf8"
  );
  console.log(`Generated ${states.length} states in states.json.`);

  // 2. Output Districts
  const districts = [];
  for (const [stateCode, names] of Object.entries(districtsByState)) {
    for (const name of names) {
      districts.push({ name, stateCode, isActive: true });
    }
  }
  fs.writeFileSync(
    path.join(seedDir, "districts.json"),
    JSON.stringify(districts, null, 2),
    "utf8"
  );
  console.log(`Generated ${districts.length} districts in districts.json.`);

  // 3. Output Colleges
  fs.writeFileSync(
    path.join(seedDir, "colleges.json"),
    JSON.stringify(premierColleges, null, 2),
    "utf8"
  );
  console.log(`Generated ${premierColleges.length} colleges in colleges.json.`);
}

generate();
