package com.example.banking;

import java.time.Instant;
import java.util.*;
import javax.crypto.spec.SecretKeySpec;
import jakarta.servlet.http.*;
import com.nimbusds.jose.*;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.*;
import org.springframework.context.annotation.*;
import org.springframework.http.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.server.ResponseStatusException;

@Configuration
public class Access {
    private final byte[] key=new byte[32];
    public Access(){new java.security.SecureRandom().nextBytes(key);}
    @Bean
    org.springframework.web.filter.OncePerRequestFilter sameOriginWrites(){
        return new org.springframework.web.filter.OncePerRequestFilter(){
            @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,jakarta.servlet.FilterChain chain) throws java.io.IOException,jakarta.servlet.ServletException {
                if(req.getRequestURI().startsWith("/api/") && "POST".equals(req.getMethod()) && !"1".equals(req.getHeader("X-Orbit-Request"))){
                    res.sendError(403);return;
                }
                chain.doFilter(req,res);
            }
        };
    }
    @Bean
    SecurityFilterChain filter(HttpSecurity http) throws Exception {
        var decoder=NimbusJwtDecoder.withSecretKey(new SecretKeySpec(key,"HmacSHA256")).build();
        // Strict first-party cookie, same-origin JSON writes, no cross-origin configuration.
        http.csrf(c->c.disable()).securityContext(c->c.requireExplicitSave(true))
            .authorizeHttpRequests(c->c.requestMatchers("/api/login","/api/register","/api/otp","/api/logout").permitAll()
            .requestMatchers("/api/**").authenticated().anyRequest().permitAll())
            .oauth2ResourceServer(o->o.bearerTokenResolver(req->{
                String uri=req.getRequestURI();
                if(!uri.startsWith("/api/") || Set.of("/api/login","/api/register","/api/logout","/api/otp").contains(uri))return null;
                if(req.getCookies()!=null)for(Cookie c:req.getCookies())if(c.getName().equals("orbitPro"))return c.getValue();
                return null;
            }).jwt(j->j.decoder(decoder)));
        return http.build();
    }
    void sign(String id,HttpServletResponse response) throws JOSEException {
        var jwt=new SignedJWT(new JWSHeader(JWSAlgorithm.HS256),new JWTClaimsSet.Builder()
            .subject(id).expirationTime(Date.from(Instant.now().plusSeconds(1800))).build());
        jwt.sign(new MACSigner(key));
        cookie(response,jwt.serialize(),1800);
    }
    void cookie(HttpServletResponse response,String token,int age){
        response.addHeader("Set-Cookie",ResponseCookie.from("orbitPro",token).httpOnly(true).path("/api").sameSite("Strict").maxAge(age).build().toString());
    }
    static String current(){return SecurityContextHolder.getContext().getAuthentication().getName();}
    static String customer(){
        String id=current();
        if(id.equals("admin"))throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        return id;
    }
    static void admin(){
        if(!current().equals("admin"))throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }
}
