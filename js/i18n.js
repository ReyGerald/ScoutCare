// ScoutCare PH — Bilingual Localization Engine (English & Filipino/Tagalog)
// Covers Dashboard, Expedition Map, Calculator, Inventory, Medical + ICE, Permits, Quiz, Reports & Settings.
const I18N_DICTIONARY = {
  en: {
    app_name: 'ScoutCare PH',
    app_motto: 'Laging Handa • Be Prepared',
    nav_home: 'Home',
    nav_explore: 'Explore',
    nav_map: 'Map',
    nav_trails: 'Trails',
    nav_firstaid: 'First Aid',
    nav_kit: 'Kit',
    nav_medicines: 'Meds',
    nav_profile: 'Profile',
    nav_camping: 'Camp Prep',
    nav_todo: 'To-Do',
    nav_essentials: '10 Essentials',
    nav_videos: 'Videos',
    nav_weather: 'Weather & Hazards',
    nav_incidents: 'Incident Reports',
    sos_btn: 'SOS',
    emergency_title: 'EMERGENCY ASSISTANCE (SOS)',
    call_911: 'Call 911',
    consult_doctor: 'Consult a Doctor / Medical Officer',
    kit_readiness: 'Kit Readiness',
    first_aid_kit: 'First Aid Kit',
    patrol_gear: 'Patrol Gear',
    medical_kit: 'Medical Kit',
    medicine_reminders: 'Medicine Reminders',
    mark_taken: 'Mark as Taken',
    mark_skipped: 'Skip Dose',
    missed_dose: 'Missed Dose',
    camping_checklist: 'Camping Preparation',
    home_dashboard: 'Camping Prep Dashboard',
    lessons: 'First-Aid Lessons & Quizzes',
    quizzes_tab: 'Quizzes',
    badges_tab: 'Badges',
    quiz_submit: '✅ Submit Quiz & View Score',
    quiz_retake: '🔀 Retake Quiz (New Shuffled Order)',
    profile: 'Profile, ICE Card & Settings',
    profile_tab: 'My Profile',
    ice_card: 'Medical + ICE Card',
    settings: 'Settings',
    search: 'Search...',
    add_item: 'Add Item',
    delete: 'Delete',
    edit: 'Edit',
    save: 'Save',
    cancel: 'Cancel',
    warning: 'Warning',
    danger: 'Danger',
    overdose_banner_title: 'DOSAGE & OVERDOSE SAFETY WARNING',
    overdose_banner_body: 'Never take a double dose if you miss one. Too much medicine can be harmful or dangerous. Always consult your parent, guardian, or Camp Medical Officer.',
    overdose_missed_alert: 'DO NOT take two doses at the same time to make up for this missed dose. Taking too much medicine is dangerous.',
    shopping_list: 'Shopping List',
    mark_purchased: 'Mark Purchased',
    total_tasks: 'Total Tasks',
    completed_tasks: 'Completed',
    remaining_tasks: 'Remaining',
    overall_prep: 'Overall Prep',
    logout: 'Switch / Log Out',
    language_label: 'Language',
    // Expedition Map & Calculator & Permits
    exp_title: '⚜️ Visayas Scout Expedition Map',
    exp_sub: '48 Main Destinations • 30 Jamboree Candidates • 100% Offline Emergency Directory',
    exp_tab_map: '🗺️ Interactive Map',
    exp_tab_dir: '📋 Destinations',
    exp_tab_jam: '🏕️ Jamboree Venues',
    exp_tab_calc: '🚌 Transport Calculator',
    exp_tab_permits: '📜 Permits & Clearances',
    exp_set_campout: '⛺ Set as My Upcoming Campout (Sync to Dashboard)',
    exp_active_campout: '✅ CURRENTLY SET AS UPCOMING CAMPOUT',
    exp_calc_title: '🚌 Visayas Scout Expedition Transportation Calculator',
    exp_calc_total: 'Total Expedition Transport Budget:',
    exp_calc_per_scout: 'Estimated Cost per Scout:',
    exp_permits_title: '📜 Philippine Camping Permits & Government Clearances Guide',
    exp_csv: '📥 CSV Export',
    // ICE & Reports
    print_card: '🖨️ Print',
    download_pdf: '📄 Download PDF',
    share_card: '📤 Share',
    blood_type: 'Blood Type',
    allergies: 'Known Allergies',
    med_conditions: 'Medical Conditions',
    incident_reports: 'Incident Reports',
    log_incident: '➕ Log Incident',
    incidents_sub: 'Document field first-aid treatments and parent notifications.'
  },
  fil: {
    app_name: 'ScoutCare PH',
    app_motto: 'Laging Handa • Be Prepared',
    nav_home: 'Home',
    nav_explore: 'Tuklasin',
    nav_map: 'Mapa',
    nav_trails: 'Trail',
    nav_firstaid: 'Unang Lunas',
    nav_kit: 'Kit',
    nav_medicines: 'Gamot',
    nav_profile: 'Profile',
    nav_camping: 'Kamping',
    nav_todo: 'Gawain',
    nav_essentials: '10 Gamit',
    nav_videos: 'Mga Video',
    nav_weather: 'Panahon at Panganib',
    nav_incidents: 'Ulat ng Insidente',
    sos_btn: 'SOS',
    emergency_title: 'EMERHENSIYA AT TULONG (SOS)',
    call_911: 'Tumawag ng 911',
    consult_doctor: 'Kumonsulta sa Doktor / Medical Officer',
    kit_readiness: 'Kahandaan ng Kit',
    first_aid_kit: 'Kit ng Unang Lunas',
    patrol_gear: 'Kagamitan ng Patrol',
    medical_kit: 'Kit Medikal',
    medicine_reminders: 'Paalala ng Gamot',
    mark_taken: 'Nainom na',
    mark_skipped: 'Hindi nainom',
    missed_dose: 'Napalampas na Dosis',
    camping_checklist: 'Paghahanda sa Kamping',
    home_dashboard: 'Pangunahing Dashboard',
    lessons: 'Aralin at Pagsusulit sa Unang Lunas',
    quizzes_tab: 'Mga Pagsusulit',
    badges_tab: 'Mga Tsapa',
    quiz_submit: '✅ Ipasa ang Pagsusulit at Tingnan ang Iskor',
    quiz_retake: '🔀 Ulitin ang Pagsusulit (Bagong Ayos)',
    profile: 'Profile, ICE Card at Settings',
    profile_tab: 'Aking Profile',
    ice_card: 'Medikal + ICE Card',
    settings: 'Mga Setting',
    search: 'Maghanap...',
    add_item: 'Magdagdag ng Aytem',
    delete: 'Burahin',
    edit: 'I-edit',
    save: 'I-save',
    cancel: 'Kanselahin',
    warning: 'Babala',
    danger: 'Panganib',
    overdose_banner_title: 'BABALA SA DOSIS AT SOBRANG PAG-INOM',
    overdose_banner_body: 'Huwag mag-double dose kung napalampas ang isang inumin. Ang sobrang dosis ng gamot ay mapanganib. Kumonsulta agad sa iyong magulang, guardian, o Camp Medical Officer.',
    overdose_missed_alert: 'HUWAG uminom ng dalawang dosis nang sabay para bawiin ang napalampas na inumin. Mapanganib ang sobrang gamot.',
    shopping_list: 'Listahan ng Bibilhin',
    mark_purchased: 'Nabili na',
    total_tasks: 'Kabuuang Gawain',
    completed_tasks: 'Tapos na',
    remaining_tasks: 'Natitira',
    overall_prep: 'Kabuuang Kahandaan',
    logout: 'Magpalit ng Account',
    language_label: 'Wika',
    // Expedition Map & Calculator & Permits
    exp_title: '⚜️ Mapa ng Ekspedisyon sa Visayas',
    exp_sub: '48 Pangunahing Lugar • 30 Jamboree Venues • 100% Gumagana Kahit Walang Signal',
    exp_tab_map: '🗺️ Interaktibong Mapa',
    exp_tab_dir: '📋 Mga Destinasyon',
    exp_tab_jam: '🏕️ Mga Venue ng Jamboree',
    exp_tab_calc: '🚌 Kalkulador ng Biyahe',
    exp_tab_permits: '📜 Mga Permit at Clearance',
    exp_set_campout: '⛺ Itakda Bilang Susunod na Campout (Dashboard)',
    exp_active_campout: '✅ KASALUKUYANG NAKATAKDANG CAMPOUT',
    exp_calc_title: '🚌 Kalkulador ng Gastos sa Transportasyon (Visayas)',
    exp_calc_total: 'Kabuuang Badyet sa Biyahe:',
    exp_calc_per_scout: 'Tinatayang Gastos Bawat Iskawt:',
    exp_permits_title: '📜 Gabay sa Permit at Clearance sa Kamping (Pilipinas)',
    exp_csv: '📥 I-export sa CSV',
    // ICE & Reports
    print_card: '🖨️ I-print',
    download_pdf: '📄 I-download PDF',
    share_card: '📤 Ibahagi',
    blood_type: 'Uri ng Dugo',
    allergies: 'Mga Allergy',
    med_conditions: 'Kondisyong Medikal',
    incident_reports: 'Mga Ulat ng Insidente',
    log_incident: '➕ Magtala ng Insidente',
    incidents_sub: 'Itala ang paunang lunas sa kamping at pag-abiso sa magulang.'
  }
};

const I18n = {
  getLang() {
    if (window.scoutState) {
      return window.scoutState.getState().settings?.language || 'en';
    }
    return 'en';
  },

  t(key) {
    const lang = this.getLang();
    const dict = I18N_DICTIONARY[lang] || I18N_DICTIONARY.en;
    return dict[key] || I18N_DICTIONARY.en[key] || key;
  },

  toggleLanguage() {
    const current = this.getLang();
    const next = current === 'en' ? 'fil' : 'en';
    window.scoutState.updateSettings({ language: next });
    if (window.App) {
      window.App.updateStaticLabels();
      window.App.navigateTo(window.App.currentView || 'dashboard', false);
      window.App.showToast(
        next === 'fil' ? 'Wika ay pinalitan sa Filipino.' : 'Language switched to English.',
        'info'
      );
    }
  }
};

window.I18n = I18n;
