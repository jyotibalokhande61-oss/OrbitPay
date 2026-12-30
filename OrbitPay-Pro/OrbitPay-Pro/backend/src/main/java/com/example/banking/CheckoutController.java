package com.example.banking;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpSession;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/checkout")
public class CheckoutController {
    private final JdbcTemplate db;
    private final String key, secret;
    private final RestClient gateway;

    public CheckoutController(JdbcTemplate db, @Value("${RAZORPAY_KEY_ID:}") String key,
                              @Value("${RAZORPAY_KEY_SECRET:}") String secret) {
        this.db=db;
        this.key=key.strip();
        this.secret=secret.strip();
        var http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
        var requests=new JdkClientHttpRequestFactory(http);
        requests.setReadTimeout(Duration.ofSeconds(18));
        gateway=RestClient.builder().requestFactory(requests)
            .baseUrl("https://api.razorpay.com/v1").build();
    }
    private String owner(HttpSession session) {
        String id=Access.customer();
        if(db.queryForObject("SELECT frozen FROM wallet WHERE handle=?",Boolean.class,id))throw new ResponseStatusException(FORBIDDEN);
        return id;
    }
    private boolean ready() {
        return key.matches("rzp_test_[A-Za-z0-9]+") && !secret.isBlank();
    }
    private JsonNode request(String path, Map<String,Object> body) {
        if(!ready()) throw new ResponseStatusException(SERVICE_UNAVAILABLE);
        try {
            var call=gateway.method(body==null?HttpMethod.GET:HttpMethod.POST)
                .uri(path).headers(h->h.setBasicAuth(key,secret));
            if(body!=null) call.contentType(MediaType.APPLICATION_JSON).body(body);
            return Objects.requireNonNull(call.retrieve().body(JsonNode.class));
        } catch(RestClientException | NullPointerException e) {
            throw new ResponseStatusException(BAD_GATEWAY);
        }
    }
    public record Amount(long paise) {}
    public record Proof(String razorpay_order_id,String razorpay_payment_id,String razorpay_signature) {}
    @GetMapping
    public Map<String,Object> history(HttpSession session) {
        String id=owner(session);
        return Map.of("ready",ready(),"owner",id,"orders",db.queryForList(
            "SELECT order_id,paise,phase,payment_id,created_ms FROM checkout_test WHERE owner_id=? ORDER BY created_ms DESC LIMIT 30",id));
    }
    @PostMapping(value="/orders",consumes="application/json")
    public Map<String,Object> create(@RequestBody Amount amount,HttpSession session) {
        String id=owner(session);
        long n=amount.paise();
        if(n<100 || n>1000000) throw new ResponseStatusException(BAD_REQUEST);
        var response=request("/orders",Map.of("amount",n,"currency","INR","receipt",UUID.randomUUID().toString()));
        String order=response.path("id").asText();
        if(!order.matches("order_[A-Za-z0-9]+") || !matchesAmount(response,n))
            throw new ResponseStatusException(BAD_GATEWAY);
        db.update("INSERT INTO checkout_test(order_id,owner_id,paise,created_ms) VALUES(?,?,?,?)",
            order,id,n,System.currentTimeMillis());
        return Map.of("key",key,"order",order,"paise",n);
    }
    private boolean matchesAmount(JsonNode p,long n) {
        return p.path("amount").asLong(-1)==n && "INR".equals(p.path("currency").asText());
    }
    private Map<String,Object> lookup(String order,String owner) {
        var rows=db.queryForList("SELECT order_id,paise,phase,payment_id FROM checkout_test WHERE order_id=? AND owner_id=?",order,owner);
        if(rows.isEmpty()) throw new ResponseStatusException(NOT_FOUND);
        return rows.getFirst();
    }
    @PostMapping(value="/verify",consumes="application/json")
    public Map<String,Object> verify(@RequestBody Proof proof,HttpSession session) {
        String id=owner(session);
        var row=lookup(proof.razorpay_order_id(),id);
        String order=(String)row.get("order_id"), pay=proof.razorpay_payment_id();
        if(!ready() || !CheckoutSignature.valid(secret,order,pay,proof.razorpay_signature()))
            throw new ResponseStatusException(FORBIDDEN);
        var payment=request("/payments/"+pay,null);
        if(!pay.equals(payment.path("id").asText())) throw new ResponseStatusException(BAD_GATEWAY);
        update(row,payment);
        return lookup(order,id);
    }
    // Reconcile a dismissed checkout or lost browser callback directly with the merchant API.
    @PostMapping(value="/refresh/{order}",consumes="application/json")
    public Map<String,Object> refresh(@PathVariable String order,HttpSession session) {
        String id=owner(session);
        var row=lookup(order,id);
        var items=request("/orders/"+row.get("order_id")+"/payments",null).path("items");
        if(!items.isArray()) throw new ResponseStatusException(BAD_GATEWAY);
        for(var p:items) update(row,p);
        return lookup(order,id);
    }
    private void update(Map<String,Object> row, JsonNode p) {
        String order=(String)row.get("order_id"), pay=p.path("id").asText(), phase=p.path("status").asText();
        if(!order.equals(p.path("order_id").asText()) || !pay.matches("pay_[A-Za-z0-9]+")
            || !matchesAmount(p,((Number)row.get("paise")).longValue()))
            throw new ResponseStatusException(BAD_GATEWAY);
        if(!Set.of("failed","authorized","captured","refunded").contains(phase)) return;
        if(phase.equals("captured") && !p.path("captured").asBoolean()) throw new ResponseStatusException(BAD_GATEWAY);
        db.update("""
            UPDATE checkout_test SET phase=?,payment_id=? WHERE order_id=? AND
              (phase IN ('created','failed') OR (phase='authorized' AND ? IN ('captured','refunded'))
              OR (phase='captured' AND ?='refunded' AND payment_id=?))
            """,phase,pay,order,phase,phase,pay);
    }
}
