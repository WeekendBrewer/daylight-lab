/* Curated city-centre coordinates and explicit standard-time comparison offsets.
 * Local observed rules come from the browser's IANA time-zone database.
 * Coordinates are rounded reference points, not municipal boundaries.
 */
(function (root) {
  'use strict';
  const cities = [
    ['orlando','Orlando','Florida','United States',28.5383,-81.3792,'America/New_York',-300],
    ['miami','Miami','Florida','United States',25.7617,-80.1918,'America/New_York',-300],
    ['tallahassee','Tallahassee','Florida','United States',30.4383,-84.2807,'America/New_York',-300],
    ['pensacola','Pensacola','Florida','United States',30.4213,-87.2169,'America/Chicago',-360],
    ['new-york','New York','New York','United States',40.7128,-74.0060,'America/New_York',-300],
    ['boston','Boston','Massachusetts','United States',42.3601,-71.0589,'America/New_York',-300],
    ['seattle','Seattle','Washington','United States',47.6062,-122.3321,'America/Los_Angeles',-480],
    ['phoenix','Phoenix','Arizona','United States',33.4484,-112.0740,'America/Phoenix',-420],
    ['anchorage','Anchorage','Alaska','United States',61.2181,-149.9003,'America/Anchorage',-540],
    ['honolulu','Honolulu','Hawaii','United States',21.3099,-157.8581,'Pacific/Honolulu',-600],
    ['los-angeles','Los Angeles','California','United States',34.0522,-118.2437,'America/Los_Angeles',-480],
    ['chicago','Chicago','Illinois','United States',41.8781,-87.6298,'America/Chicago',-360],
    ['detroit','Detroit','Michigan','United States',42.3314,-83.0458,'America/Detroit',-300],
    ['indianapolis','Indianapolis','Indiana','United States',39.7684,-86.1581,'America/Indiana/Indianapolis',-300],
    ['houston','Houston','Texas','United States',29.7604,-95.3698,'America/Chicago',-360],
    ['denver','Denver','Colorado','United States',39.7392,-104.9903,'America/Denver',-420],
    ['vancouver','Vancouver','British Columbia','Canada',49.2827,-123.1207,'America/Vancouver',-480],
    ['toronto','Toronto','Ontario','Canada',43.6532,-79.3832,'America/Toronto',-300],
    ['mexico-city','Mexico City','','Mexico',19.4326,-99.1332,'America/Mexico_City',-360],
    ['london','London','England','United Kingdom',51.5074,-0.1278,'Europe/London',0],
    ['paris','Paris','','France',48.8566,2.3522,'Europe/Paris',60],
    ['berlin','Berlin','','Germany',52.5200,13.4050,'Europe/Berlin',60],
    ['madrid','Madrid','','Spain',40.4168,-3.7038,'Europe/Madrid',60],
    ['reykjavik','Reykjavik','','Iceland',64.1466,-21.9426,'Atlantic/Reykjavik',0],
    ['tromso','Tromsø','','Norway',69.6492,18.9553,'Europe/Oslo',60],
    ['stockholm','Stockholm','','Sweden',59.3293,18.0686,'Europe/Stockholm',60],
    ['tokyo','Tokyo','','Japan',35.6762,139.6503,'Asia/Tokyo',540],
    ['singapore','Singapore','','Singapore',1.3521,103.8198,'Asia/Singapore',480],
    ['mumbai','Mumbai','Maharashtra','India',19.0760,72.8777,'Asia/Kolkata',330],
    ['kathmandu','Kathmandu','','Nepal',27.7172,85.3240,'Asia/Kathmandu',345],
    ['shanghai','Shanghai','','China',31.2304,121.4737,'Asia/Shanghai',480],
    ['sydney','Sydney','New South Wales','Australia',-33.8688,151.2093,'Australia/Sydney',600],
    ['perth','Perth','Western Australia','Australia',-31.9523,115.8613,'Australia/Perth',480],
    ['melbourne','Melbourne','Victoria','Australia',-37.8136,144.9631,'Australia/Melbourne',600],
    ['auckland','Auckland','','New Zealand',-36.8509,174.7645,'Pacific/Auckland',720],
    ['cape-town','Cape Town','Western Cape','South Africa',-33.9249,18.4241,'Africa/Johannesburg',120],
    ['buenos-aires','Buenos Aires','','Argentina',-34.6037,-58.3816,'America/Argentina/Buenos_Aires',-180],
    ['santiago','Santiago','','Chile',-33.4489,-70.6693,'America/Santiago',-240],
    ['cairo','Cairo','','Egypt',30.0444,31.2357,'Africa/Cairo',120],
    ['johannesburg','Johannesburg','Gauteng','South Africa',-26.2041,28.0473,'Africa/Johannesburg',120],
    ['nairobi','Nairobi','','Kenya',-1.2921,36.8219,'Africa/Nairobi',180],
    ['dubai','Dubai','','United Arab Emirates',25.2048,55.2708,'Asia/Dubai',240],
    ['adelaide','Adelaide','South Australia','Australia',-34.9285,138.6007,'Australia/Adelaide',570],
    ['halifax','Halifax','Nova Scotia','Canada',44.6488,-63.5752,'America/Halifax',-240],
    ['st-johns','St. John’s','Newfoundland and Labrador','Canada',47.5615,-52.7126,'America/St_Johns',-210],
    ['lord-howe','Lord Howe Island','New South Wales','Australia',-31.5553,159.0821,'Australia/Lord_Howe',630],
    ['helsinki','Helsinki','','Finland',60.1699,24.9384,'Europe/Helsinki',120],
    ['dublin','Dublin','','Ireland',53.3498,-6.2603,'Europe/Dublin',0]
  ].map(function (row) {
    const keys = ['id','name','region','country','lat','lon','zone','standardOffset'];
    return Object.freeze(Object.fromEntries(keys.map(function (key, i) { return [key, row[i]]; })));
  });
  root.DAYLIGHT_CITIES = Object.freeze(cities);
  if (typeof module !== 'undefined' && module.exports) module.exports = cities;
})(typeof globalThis !== 'undefined' ? globalThis : this);
