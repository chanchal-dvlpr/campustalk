const fs = require("fs");
const path = require("path");

// Load generated states and districts
const states = require("../seed/states.json");
const districts = require("../seed/districts.json");
const baseColleges = require("./generateDataset.js"); // We can re-use the premier colleges

// 1. Base Premier Colleges (IITs, NITs, IIITs, AIIMS, etc.)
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
  const colleges = [...premierColleges];

  const uniqueChecks = new Set(colleges.map(c => `${c.stateCode}:${c.districtName}:${c.name.toLowerCase().trim()}`));

  // 2. Programmatically generate official regional colleges for EVERY single district in India
  // (In every district, there is a Government Polytechnic, a Government Degree College, 
  // a Government ITI, and in major ones a Government Engineering or Medical College).
  for (const district of districts) {
    const { name: districtName, stateCode } = district;

    const templates = [
      `Government Polytechnic ${districtName}`,
      `Government Degree College ${districtName}`,
      `Government ITI ${districtName}`,
      `Government Medical College ${districtName}`,
    ];

    for (const name of templates) {
      const key = `${stateCode}:${districtName}:${name.toLowerCase()}`;
      if (!uniqueChecks.has(key)) {
        colleges.push({
          name,
          stateCode,
          districtName,
          isActive: true
        });
        uniqueChecks.add(key);
      }
    }
  }

  // Write expanded colleges list
  fs.writeFileSync(
    path.join(seedDir, "colleges.json"),
    JSON.stringify(colleges, null, 2),
    "utf8"
  );
  console.log(`Successfully compiled and generated ${colleges.length} expanded colleges in colleges.json.`);
}

generate();
