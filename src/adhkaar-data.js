// Morning & evening adhkaar.
// Each item: arabic, translit, meaning, count, and optional `when`
// ('morning' | 'evening') to limit it to one session. Items without
// `when` are recited in both. `ar` / `tr` overrides hold the evening
// wording where it differs from the morning one.

export const INTRO_QUOTES = [
  {
    text: 'The morning and evening adhkaar are a stronger fortress than the wall of Ya’jooj and Ma’jooj, for the one who says them while his heart is present.',
    by: 'Shaykh Ibn Uthaymeen',
  },
  {
    text: 'Whoever maintains the morning and evening adhkaar, the adhkaar after the prayers, and the adhkaar before sleeping will be written among “those who remember Allah much.”',
    by: 'Ibn as-Salah',
  },
]

const ITEMS = [
  {
    id: 'kursi',
    title: 'Ayat al-Kursi',
    count: 1,
    arabic: 'أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ\nاللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ، لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ، لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ، مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ، يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ، وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ، وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ، وَلَا يَئُودُهُ حِفْظُهُمَا، وَهُوَ الْعَلِيُّ الْعَظِيمُ',
    translit: "A'oothu billaahi minash-Shaytaanir-rajeem.\nAllaahu laa 'ilaaha 'illaa Huwal-Hayyul-Qayyoom, laa ta'khuthuhu sinatun wa laa nawm, lahu maa fis-samaawaati wa maa fil-'ardh, man thal-lathee yashfa'u 'indahu 'illaa bi'ithnih, ya'lamu maa bayna 'aydeehim wa maa khalfahum, wa laa yuheetoona bishay'im-min 'ilmihi 'illaa bimaa shaa'a, wasi'a kursiyyuhus-samaawaati wal'ardh, wa laa ya'ooduhu hifdhuhumaa, wa Huwal-'Aliyyul-'Adheem.",
    meaning: 'I seek refuge in Allah from Shaytan the accursed. Allah — there is no god but He, the Ever-Living, the Sustainer of all. Neither drowsiness nor sleep overtakes Him. To Him belongs whatever is in the heavens and the earth. Who can intercede with Him except by His permission? He knows what is before them and what is behind them, and they encompass nothing of His knowledge except what He wills. His Kursi extends over the heavens and the earth, and preserving them does not tire Him. He is the Most High, the Most Great.',
  },
  {
    id: 'ikhlas',
    title: 'Surah al-Ikhlas',
    count: 3,
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ\nقُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ',
    translit: "Bismillaahir-Rahmaanir-Raheem.\nQul Huwallaahu 'Ahad. Allaahus-Samad. Lam yalid wa lam yoolad. Wa lam yakun lahu kufuwan 'ahad.",
    meaning: 'In the name of Allah, the Most Merciful, the Most Compassionate. Say: He is Allah, the One. Allah, the Self-Sufficient. He neither begets nor is born, and there is none comparable to Him.',
  },
  {
    id: 'falaq',
    title: 'Surah al-Falaq',
    count: 3,
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ\nقُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِنْ شَرِّ مَا خَلَقَ ۝ وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ',
    translit: "Bismillaahir-Rahmaanir-Raheem.\nQul 'a'oothu birabbil-falaq. Min sharri maa khalaq. Wa min sharri ghaasiqin 'ithaa waqab. Wa min sharrin-naffaathaati fil-'uqad. Wa min sharri haasidin 'ithaa hasad.",
    meaning: 'Say: I seek refuge in the Lord of daybreak, from the evil of what He created, from the evil of darkness when it settles, from the evil of those who blow on knots, and from the evil of an envier when he envies.',
  },
  {
    id: 'nas',
    title: 'Surah an-Nas',
    count: 3,
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ\nقُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ ۝ إِلَهِ النَّاسِ ۝ مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ۝ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ۝ مِنَ الْجِنَّةِ وَالنَّاسِ',
    translit: "Bismillaahir-Rahmaanir-Raheem.\nQul 'a'oothu birabbin-naas. Malikin-naas. 'Ilaahin-naas. Min sharril-waswaasil-khannaas. Allathee yuwaswisu fee sudoorin-naas. Minal-jinnati wan-naas.",
    meaning: 'Say: I seek refuge in the Lord of mankind, the King of mankind, the God of mankind, from the evil of the retreating whisperer, who whispers into the hearts of mankind, from among the jinn and mankind.',
  },
  {
    id: 'asbahna-mulk',
    count: 1,
    arabic: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ',
    translit: "Asbahnaa wa 'asbahal-mulku lillaah, walhamdu lillaah, laa 'ilaaha 'illallaahu wahdahu laa shareeka lah, lahul-mulku wa lahul-hamdu wa Huwa 'alaa kulli shay'in Qadeer. Rabbi 'as'aluka khayra maa fee haathal-yawmi wa khayra maa ba'dahu, wa 'a'oothu bika min sharri maa fee haathal-yawmi wa sharri maa ba'dahu. Rabbi 'a'oothu bika minal-kasali wa soo'il-kibar. Rabbi 'a'oothu bika min 'athaabin fin-naari wa 'athaabin fil-qabr.",
    meaning: 'We have reached the morning and the dominion belongs to Allah, and all praise is for Allah. There is no god but Allah alone, without partner; His is the dominion and His the praise, and He is capable of all things. My Lord, I ask You for the good of this day and the good of what follows it, and I seek refuge in You from the evil of this day and the evil of what follows it. My Lord, I seek refuge in You from laziness and the misery of old age. My Lord, I seek refuge in You from punishment in the Fire and punishment in the grave.',
    evening: {
      arabic: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ',
      translit: "Amsaynaa wa 'amsal-mulku lillaah, walhamdu lillaah, laa 'ilaaha 'illallaahu wahdahu laa shareeka lah, lahul-mulku wa lahul-hamdu wa Huwa 'alaa kulli shay'in Qadeer. Rabbi 'as'aluka khayra maa fee haathihil-laylati wa khayra maa ba'dahaa, wa 'a'oothu bika min sharri maa fee haathihil-laylati wa sharri maa ba'dahaa. Rabbi 'a'oothu bika minal-kasali wa soo'il-kibar. Rabbi 'a'oothu bika min 'athaabin fin-naari wa 'athaabin fil-qabr.",
      meaning: 'We have reached the evening and the dominion belongs to Allah, and all praise is for Allah. There is no god but Allah alone, without partner; His is the dominion and His the praise, and He is capable of all things. My Lord, I ask You for the good of this night and the good of what follows it, and I seek refuge in You from the evil of this night and the evil of what follows it. My Lord, I seek refuge in You from laziness and the misery of old age. My Lord, I seek refuge in You from punishment in the Fire and punishment in the grave.',
    },
  },
  {
    id: 'bika-asbahna',
    count: 1,
    arabic: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ',
    translit: "Allaahumma bika 'asbahnaa, wa bika 'amsaynaa, wa bika nahyaa, wa bika namootu, wa 'ilaykan-nushoor.",
    meaning: 'O Allah, by You we enter the morning and by You we enter the evening, by You we live and by You we die, and to You is the resurrection.',
    evening: {
      arabic: 'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ',
      translit: "Allaahumma bika 'amsaynaa, wa bika 'asbahnaa, wa bika nahyaa, wa bika namootu, wa 'ilaykal-maseer.",
      meaning: 'O Allah, by You we enter the evening and by You we enter the morning, by You we live and by You we die, and to You is the final return.',
    },
  },
  {
    id: 'sayyid-istighfar',
    title: 'Sayyid al-Istighfar',
    count: 1,
    arabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
    translit: "Allaahumma 'Anta Rabbee laa 'ilaaha 'illaa 'Anta, khalaqtanee wa 'anaa 'abduka, wa 'anaa 'alaa 'ahdika wa wa'dika mas-tata'tu, 'a'oothu bika min sharri maa sana'tu, 'aboo'u laka bini'matika 'alayya, wa 'aboo'u bithanbee faghfir lee fa'innahu laa yaghfiruth-thunooba 'illaa 'Anta.",
    meaning: 'O Allah, You are my Lord; there is no god but You. You created me and I am Your servant, and I am upon Your covenant and promise as much as I am able. I seek refuge in You from the evil of what I have done. I acknowledge Your favour upon me and I acknowledge my sin, so forgive me, for none forgives sins except You.',
  },
  {
    id: 'ush-hiduka',
    count: 4,
    arabic: 'اللَّهُمَّ إِنِّي أَصْبَحْتُ أُشْهِدُكَ، وَأُشْهِدُ حَمَلَةَ عَرْشِكَ، وَمَلَائِكَتَكَ، وَجَمِيعَ خَلْقِكَ، أَنَّكَ أَنْتَ اللَّهُ لَا إِلَهَ إِلَّا أَنْتَ وَحْدَكَ لَا شَرِيكَ لَكَ، وَأَنَّ مُحَمَّدًا عَبْدُكَ وَرَسُولُكَ',
    translit: "Allaahumma 'innee 'asbahtu 'ush-hiduka, wa 'ush-hidu hamalata 'arshika, wa malaa'ikataka, wa jamee'a khalqika, 'annaka 'Antallaahu laa 'ilaaha 'illaa 'Anta wahdaka laa shareeka laka, wa 'anna Muhammadan 'abduka wa Rasooluka.",
    meaning: 'O Allah, I have entered the morning calling You, the bearers of Your Throne, Your angels and all of Your creation to witness that You are Allah — there is no god but You alone, without partner — and that Muhammad is Your servant and Messenger.',
    evening: {
      arabic: 'اللَّهُمَّ إِنِّي أَمْسَيْتُ أُشْهِدُكَ، وَأُشْهِدُ حَمَلَةَ عَرْشِكَ، وَمَلَائِكَتَكَ، وَجَمِيعَ خَلْقِكَ، أَنَّكَ أَنْتَ اللَّهُ لَا إِلَهَ إِلَّا أَنْتَ وَحْدَكَ لَا شَرِيكَ لَكَ، وَأَنَّ مُحَمَّدًا عَبْدُكَ وَرَسُولُكَ',
      translit: "Allaahumma 'innee 'amsaytu 'ush-hiduka, wa 'ush-hidu hamalata 'arshika, wa malaa'ikataka, wa jamee'a khalqika, 'annaka 'Antallaahu laa 'ilaaha 'illaa 'Anta wahdaka laa shareeka laka, wa 'anna Muhammadan 'abduka wa Rasooluka.",
      meaning: 'O Allah, I have entered the evening calling You, the bearers of Your Throne, Your angels and all of Your creation to witness that You are Allah — there is no god but You alone, without partner — and that Muhammad is Your servant and Messenger.',
    },
  },
  {
    id: 'ni-mah',
    count: 1,
    arabic: 'اللَّهُمَّ مَا أَصْبَحَ بِي مِنْ نِعْمَةٍ أَوْ بِأَحَدٍ مِنْ خَلْقِكَ فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ، فَلَكَ الْحَمْدُ وَلَكَ الشُّكْرُ',
    translit: "Allaahumma maa 'asbaha bee min ni'matin 'aw bi'ahadin min khalqika faminka wahdaka laa shareeka laka, falakal-hamdu wa lakash-shukr.",
    meaning: 'O Allah, whatever blessing I or any of Your creation have this morning is from You alone, without partner. So to You is all praise and to You all thanks.',
    evening: {
      arabic: 'اللَّهُمَّ مَا أَمْسَى بِي مِنْ نِعْمَةٍ أَوْ بِأَحَدٍ مِنْ خَلْقِكَ فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ، فَلَكَ الْحَمْدُ وَلَكَ الشُّكْرُ',
      translit: "Allaahumma maa 'amsaa bee min ni'matin 'aw bi'ahadin min khalqika faminka wahdaka laa shareeka laka, falakal-hamdu wa lakash-shukr.",
      meaning: 'O Allah, whatever blessing I or any of Your creation have this evening is from You alone, without partner. So to You is all praise and to You all thanks.',
    },
  },
  {
    id: 'aafini',
    count: 3,
    arabic: 'اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ. اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْكُفْرِ وَالْفَقْرِ، وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، لَا إِلَهَ إِلَّا أَنْتَ',
    translit: "Allaahumma 'aafinee fee badanee, Allaahumma 'aafinee fee sam'ee, Allaahumma 'aafinee fee basaree, laa 'ilaaha 'illaa 'Anta. Allaahumma 'innee 'a'oothu bika minal-kufri wal-faqr, wa 'a'oothu bika min 'athaabil-qabr, laa 'ilaaha 'illaa 'Anta.",
    meaning: 'O Allah, grant me well-being in my body. O Allah, grant me well-being in my hearing. O Allah, grant me well-being in my sight. There is no god but You. O Allah, I seek refuge in You from disbelief and poverty, and I seek refuge in You from the punishment of the grave. There is no god but You.',
  },
  {
    id: 'hasbiyallah',
    count: 7,
    arabic: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ، وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ',
    translit: "Hasbiyallaahu laa 'ilaaha 'illaa Huwa, 'alayhi tawakkaltu, wa Huwa Rabbul-'Arshil-'Adheem.",
    meaning: 'Allah is sufficient for me; there is no god but He. In Him I put my trust, and He is the Lord of the Mighty Throne.',
  },
  {
    id: 'afwa',
    count: 1,
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي، وَآمِنْ رَوْعَاتِي، اللَّهُمَّ احْفَظْنِي مِنْ بَيْنِ يَدَيَّ، وَمِنْ خَلْفِي، وَعَنْ يَمِينِي، وَعَنْ شِمَالِي، وَمِنْ فَوْقِي، وَأَعُوذُ بِعَظَمَتِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي',
    translit: "Allaahumma 'innee 'as'alukal-'afwa wal-'aafiyata fid-dunyaa wal-'aakhirah. Allaahumma 'innee 'as'alukal-'afwa wal-'aafiyata fee deenee wa dunyaaya wa 'ahlee wa maalee. Allaahummas-tur 'awraatee, wa 'aamin raw'aatee. Allaahummah-fadhnee min bayni yadayya, wa min khalfee, wa 'an yameenee, wa 'an shimaalee, wa min fawqee, wa 'a'oothu bi'adhamatika 'an 'ughtaala min tahtee.",
    meaning: 'O Allah, I ask You for pardon and well-being in this world and the Hereafter. O Allah, I ask You for pardon and well-being in my religion, my worldly affairs, my family and my wealth. O Allah, conceal my faults and calm my fears. O Allah, guard me from in front of me and behind me, from my right and my left, and from above me, and I seek refuge in Your greatness from being struck down from beneath me.',
  },
  {
    id: 'alimal-ghayb',
    count: 1,
    arabic: 'اللَّهُمَّ عَالِمَ الْغَيْبِ وَالشَّهَادَةِ، فَاطِرَ السَّمَاوَاتِ وَالْأَرْضِ، رَبَّ كُلِّ شَيْءٍ وَمَلِيكَهُ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا أَنْتَ، أَعُوذُ بِكَ مِنْ شَرِّ نَفْسِي، وَمِنْ شَرِّ الشَّيْطَانِ وَشِرْكِهِ، وَأَنْ أَقْتَرِفَ عَلَى نَفْسِي سُوءًا أَوْ أَجُرَّهُ إِلَى مُسْلِمٍ',
    translit: "Allaahumma 'Aalimal-ghaybi wash-shahaadah, faatiras-samaawaati wal-'ardh, Rabba kulli shay'in wa maleekah, 'ash-hadu 'an laa 'ilaaha 'illaa 'Anta, 'a'oothu bika min sharri nafsee, wa min sharrish-shaytaani wa shirkih, wa 'an 'aqtarifa 'alaa nafsee soo'an 'aw 'ajurrahu 'ilaa Muslim.",
    meaning: 'O Allah, Knower of the unseen and the seen, Creator of the heavens and the earth, Lord and Sovereign of all things, I bear witness that there is no god but You. I seek refuge in You from the evil of my own self, from the evil of Shaytan and his call to shirk, and from bringing evil upon myself or upon another Muslim.',
  },
  {
    id: 'bismillah-la-yadurr',
    count: 3,
    arabic: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ، وَهُوَ السَّمِيعُ الْعَلِيمُ',
    translit: "Bismillaahil-lathee laa yadhurru ma'as-mihi shay'un fil-'ardhi wa laa fis-samaa'i, wa Huwas-Samee'ul-'Aleem.",
    meaning: 'In the name of Allah, with whose name nothing on earth or in the heavens can cause harm, and He is the All-Hearing, the All-Knowing.',
  },
  {
    id: 'raditu',
    count: 3,
    arabic: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا',
    translit: "Radheetu billaahi Rabban, wa bil-'Islaami deenan, wa bi-Muhammadin (sallallaahu 'alayhi wa sallam) Nabiyyan.",
    meaning: 'I am pleased with Allah as my Lord, with Islam as my religion, and with Muhammad ﷺ as my Prophet.',
  },
  {
    id: 'ya-hayyu',
    count: 1,
    arabic: 'يَا حَيُّ يَا قَيُّومُ، بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ',
    translit: "Yaa Hayyu yaa Qayyoom, birahmatika 'astagheeth, 'aslih lee sha'nee kullah, wa laa takilnee 'ilaa nafsee tarfata 'ayn.",
    meaning: 'O Ever-Living, O Sustainer of all, by Your mercy I seek help. Set right all of my affairs and do not leave me to myself even for the blink of an eye.',
  },
  {
    id: 'khayra-hadhal-yawm',
    count: 1,
    arabic: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ رَبِّ الْعَالَمِينَ، اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ هَذَا الْيَوْمِ: فَتْحَهُ، وَنَصْرَهُ، وَنُورَهُ، وَبَرَكَتَهُ، وَهُدَاهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِيهِ وَشَرِّ مَا بَعْدَهُ',
    translit: "Asbahnaa wa 'asbahal-mulku lillaahi Rabbil-'aalameen. Allaahumma 'innee 'as'aluka khayra haathal-yawm: fathahu, wa nasrahu, wa noorahu, wa barakatahu, wa hudaahu, wa 'a'oothu bika min sharri maa feehi wa sharri maa ba'dah.",
    meaning: 'We have reached the morning and the dominion belongs to Allah, Lord of the worlds. O Allah, I ask You for the good of this day: its victory, its help, its light, its blessing and its guidance, and I seek refuge in You from the evil in it and the evil after it.',
    evening: {
      arabic: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ رَبِّ الْعَالَمِينَ، اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ هَذِهِ اللَّيْلَةِ: فَتْحَهَا، وَنَصْرَهَا، وَنُورَهَا، وَبَرَكَتَهَا، وَهُدَاهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِيهَا وَشَرِّ مَا بَعْدَهَا',
      translit: "Amsaynaa wa 'amsal-mulku lillaahi Rabbil-'aalameen. Allaahumma 'innee 'as'aluka khayra haathihil-laylah: fathahaa, wa nasrahaa, wa noorahaa, wa barakatahaa, wa hudaahaa, wa 'a'oothu bika min sharri maa feehaa wa sharri maa ba'dahaa.",
      meaning: 'We have reached the evening and the dominion belongs to Allah, Lord of the worlds. O Allah, I ask You for the good of this night: its victory, its help, its light, its blessing and its guidance, and I seek refuge in You from the evil in it and the evil after it.',
    },
  },
  {
    id: 'fitrah',
    count: 1,
    arabic: 'أَصْبَحْنَا عَلَى فِطْرَةِ الْإِسْلَامِ، وَعَلَى كَلِمَةِ الْإِخْلَاصِ، وَعَلَى دِينِ نَبِيِّنَا مُحَمَّدٍ ﷺ، وَعَلَى مِلَّةِ أَبِينَا إِبْرَاهِيمَ، حَنِيفًا مُسْلِمًا، وَمَا كَانَ مِنَ الْمُشْرِكِينَ',
    translit: "Asbahnaa 'alaa fitratil-'Islaam, wa 'alaa kalimatil-'ikhlaas, wa 'alaa deeni Nabiyyinaa Muhammadin ﷺ, wa 'alaa millati 'abeenaa 'Ibraaheem, haneefan Musliman, wa maa kaana minal-mushrikeen.",
    meaning: 'We have entered the morning upon the natural way of Islam, upon the word of sincere devotion, upon the religion of our Prophet Muhammad ﷺ, and upon the way of our father Ibrahim, who was upright and a Muslim, and was not of those who associate partners with Allah.',
    evening: {
      arabic: 'أَمْسَيْنَا عَلَى فِطْرَةِ الْإِسْلَامِ، وَعَلَى كَلِمَةِ الْإِخْلَاصِ، وَعَلَى دِينِ نَبِيِّنَا مُحَمَّدٍ ﷺ، وَعَلَى مِلَّةِ أَبِينَا إِبْرَاهِيمَ، حَنِيفًا مُسْلِمًا، وَمَا كَانَ مِنَ الْمُشْرِكِينَ',
      translit: "Amsaynaa 'alaa fitratil-'Islaam, wa 'alaa kalimatil-'ikhlaas, wa 'alaa deeni Nabiyyinaa Muhammadin ﷺ, wa 'alaa millati 'abeenaa 'Ibraaheem, haneefan Musliman, wa maa kaana minal-mushrikeen.",
      meaning: 'We have entered the evening upon the natural way of Islam, upon the word of sincere devotion, upon the religion of our Prophet Muhammad ﷺ, and upon the way of our father Ibrahim, who was upright and a Muslim, and was not of those who associate partners with Allah.',
    },
  },
  {
    id: 'audhu-kalimat',
    when: 'evening',
    count: 3,
    arabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
    translit: "A'oothu bikalimaatil-laahit-taammaati min sharri maa khalaq.",
    meaning: 'I seek refuge in the perfect words of Allah from the evil of what He has created.',
  },
  {
    id: 'subhanallah-100',
    count: 100,
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    translit: 'Subhaanallaahi wa bihamdih.',
    meaning: 'Glory be to Allah, and praise be to Him.',
  },
  {
    id: 'tahlil',
    count: 10,
    countNote: '10 or 100 times',
    arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    translit: "Laa 'ilaaha 'illallaahu wahdahu laa shareeka lah, lahul-mulku wa lahul-hamdu, wa Huwa 'alaa kulli shay'in Qadeer.",
    meaning: 'There is no god but Allah alone, without partner. His is the dominion and His is the praise, and He is capable of all things.',
  },
  {
    id: 'adada-khalqih',
    when: 'morning',
    count: 3,
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ',
    translit: "Subhaanallaahi wa bihamdih, 'adada khalqih, wa ridhaa nafsih, wa zinata 'arshih, wa midaada kalimaatih.",
    meaning: 'Glory be to Allah and praise be to Him, as many times as the number of His creation, as much as pleases Him, as much as the weight of His Throne, and as much as the ink of His words.',
  },
  {
    id: 'ilman-nafi',
    when: 'morning',
    count: 1,
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',
    translit: "Allaahumma 'innee 'as'aluka 'ilman naafi'an, wa rizqan tayyiban, wa 'amalan mutaqabbalan.",
    meaning: 'O Allah, I ask You for beneficial knowledge, good and pure provision, and deeds that are accepted.',
  },
  {
    id: 'istighfar-100',
    when: 'morning',
    count: 100,
    countNote: '100 times during the day',
    arabic: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ',
    translit: "Astaghfirullaaha wa 'atoobu 'ilayh.",
    meaning: 'I seek the forgiveness of Allah and I repent to Him.',
  },
  {
    id: 'salawat',
    count: 10,
    arabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
    translit: "Allaahumma salli wa sallim 'alaa Nabiyyinaa Muhammad.",
    meaning: 'O Allah, send prayers and peace upon our Prophet Muhammad.',
  },
]

/** Returns the list for a session ('morning' | 'evening'), with evening wording applied. */
export function getAdhkaar(session) {
  return ITEMS
    .filter(it => !it.when || it.when === session)
    .map(it => {
      const { evening, ...base } = it
      return session === 'evening' && evening ? { ...base, ...evening } : base
    })
}
