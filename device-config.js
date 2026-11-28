// Public verification key only. Private key remains with issuer.
window.VF_DEVICE_ISSUER=Object.freeze({"kty":"EC","crv":"P-256","x":"kSh_jgsxc3zfYD1OqESliswfFfjbUe4Xtp-GG-qukbM","y":"KuPe1lmyTSVoDIHPjh75BxdwF_vXQQe-EUKNrFpS8f4"});

// Additional seller-link issuer; retain the original issuer for existing customers.
window.VF_DEVICE_ISSUERS=Object.freeze([window.VF_DEVICE_ISSUER,Object.freeze({"kty":"EC","crv":"P-256","x":"SeCTA9iJGl5XSKQfnWszD9482XEN8tT85cge-XLJuIo","y":"UWJ2_BbbwccXTo9Borp5d-31njdFHioBSI9UOxlAKpM"}),Object.freeze({"kty":"EC","crv":"P-256","x":"Z3x_xXkqMQzGs2J94OAjyUEjhTmaruFlDPJo4NJEoBg","y":"OLaR0kWPnJ5h_UP6Q086n8bL4plU-l8El-r1da5ilyE"})]);
