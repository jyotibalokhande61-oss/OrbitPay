package com.example.banking;

import com.example.banking.service.FraudClient;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.UUID;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class Samples implements CommandLineRunner {
    private final JdbcTemplate db;
    private final FraudClient model;
    public Samples(JdbcTemplate db,FraudClient model){this.db=db;this.model=model;}
    @Override @Transactional
    public void run(String... args) throws Exception{
        if(db.queryForObject("SELECT COUNT(*) FROM payment",Long.class)>0)return;
        String[] people={"anaya","rohan","meera","kabir","sara"};
        String[] notes={"Lunch","Metro pass","Books","Groceries","Trip share"};
        int[] amounts={320,1400,650,2400,960,425,1500,620,850,2800,1200,920,780,1340,540,75000};
        for(int i=0;i<amounts.length;i++){
            boolean incoming=i%4==1;
            String from=incoming?people[i%5]:"jyotiba",to=incoming?"jyotiba":people[i%5];
            long when=System.currentTimeMillis()-(15-i)*2L*86400000-7200000;
            int hour=java.time.Instant.ofEpochMilli(when).atZone(java.time.ZoneId.systemDefault()).getHour();
            var result=model.predict(amounts[i],hour,0);
            boolean held=Boolean.TRUE.equals(result.get("suspicious"));
            long n=amounts[i]*100L;
            if(!held){
                db.update("UPDATE wallet SET paise=paise-? WHERE handle=?",n,from);
                db.update("UPDATE wallet SET paise=paise+? WHERE handle=?",n,to);
            }
            db.update("INSERT INTO payment(ref,sender,recipient,paise,memo,score,held,created,decision,evidence,posted) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                UUID.randomUUID().toString(),from,to,n,i==15?"Equipment":notes[i%5],result.get("riskScore"),held,when,
                held?"pending":"sent",new ObjectMapper().writeValueAsString(result),held?null:when);
        }
    }
}
