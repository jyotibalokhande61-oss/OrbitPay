package com.example.banking;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

final class CheckoutSignature {
    static boolean valid(String secret,String order,String payment,String signature) {
        if(payment==null || !payment.matches("pay_[A-Za-z0-9]+") ||
           signature==null || !signature.matches("[0-9a-fA-F]{64}")) return false;
        try {
            Mac mac=Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8),"HmacSHA256"));
            byte[] expected=mac.doFinal((order+"|"+payment).getBytes(StandardCharsets.UTF_8));
            return MessageDigest.isEqual(expected,HexFormat.of().parseHex(signature));
        } catch(GeneralSecurityException ex) { throw new IllegalStateException(ex); }
    }
}
