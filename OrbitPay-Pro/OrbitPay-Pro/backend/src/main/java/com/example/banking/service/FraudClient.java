package com.example.banking.service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import java.util.Map;
@Service
public class FraudClient {
 private final RestClient client;
 public FraudClient(RestClient.Builder builder, @Value("${ml.service.url}") String url) { client=builder.baseUrl(url).build(); }
 @SuppressWarnings("unchecked")
 public Map<String,Object> predict(double amount, int hour, long frequency) {
  try { return client.post().uri("/predict").body(Map.of("amount",amount,"hour",hour,"transactionsLastHour",frequency)).retrieve().body(Map.class); }
  catch(Exception ex) { throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,"Scoring unavailable",ex); }
 }
}
