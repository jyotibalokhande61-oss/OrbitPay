package com.example.banking;

import java.time.LocalTime;
import java.util.Map;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import com.example.banking.service.FraudClient;
import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

@RestController
@RequestMapping("/api")
public class WalletController {
    private final JdbcTemplate db;
    private final FraudClient forest;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder();

    private final Events events;
    private final Access access;
    private final JavaMailSender mail;
    private final String adminHash;
    private final RestClient intelligence;
    public WalletController(JdbcTemplate db,FraudClient forest,Events events,Access access,JavaMailSender mail,
            @Value("${ADMIN_PASSWORD}") String password,@Value("${ml.service.url}") String url){
        this.db=db;this.forest=forest;this.events=events;this.access=access;this.mail=mail;
        if(password.isBlank())throw new IllegalArgumentException("Set ADMIN_PASSWORD");
        this.adminHash=passwords.encode(password);
        intelligence=RestClient.builder().baseUrl(url).build();
    }
    public record Login(String handle,String name,String password,String email){}
    public record Code(String code){}
    private record Challenge(String handle,String code,long expires,int attempts){}
    public record Transfer(String ref, String from, String recipient, long paise, String memo) {}

    private void check(boolean ok, String reason) {
        if (!ok) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, reason);
    }

    private void challenge(HttpSession session,String handle,String email){
        String code=Integer.toString(100000+new java.security.SecureRandom().nextInt(900000));
        SimpleMailMessage msg=new SimpleMailMessage();
        msg.setFrom("login@orbit.test");msg.setTo(email);msg.setSubject("Orbit Pay Pro • "+handle);
        msg.setText("Your local verification code is "+code+". Expires in five minutes.");
        mail.send(msg);
        session.setAttribute("challenge",new Challenge(handle,code,System.currentTimeMillis()+300000,5));
    }
    @PostMapping(value="/register",consumes="application/json")
    @Transactional
    public void register(@RequestBody Login l,HttpSession session){
        check(l.handle()!=null && l.handle().matches("[a-z][a-z0-9]{2,19}") && !l.handle().equals("admin"),"Invalid ID");
        check(l.name()!=null && !l.name().isBlank() && l.name().length()<=50,"Invalid name");
        check(l.password()!=null && l.password().length()>=8 && l.password().getBytes(java.nio.charset.StandardCharsets.UTF_8).length<=72,"Invalid password");
        String email=l.handle()+"@orbit.test";
        try{
            db.update("INSERT INTO wallet(handle,display_name,pass_hash,paise,email) VALUES(?,?,?,10000000,?)",
                l.handle(),l.name().strip(),passwords.encode(l.password()),email);
        } catch(DuplicateKeyException ex){throw new ResponseStatusException(HttpStatus.CONFLICT);}
        challenge(session,l.handle(),email);
        events.refresh();
    }
    @PostMapping(value="/login",consumes="application/json")
    public Map<String,Boolean> login(@RequestBody Login l,HttpSession session,HttpServletResponse response)throws Exception{
        String h=l.handle();
        session.removeAttribute("challenge");
        check(h!=null && h.matches("[a-z][a-z0-9]{2,19}"),"Invalid ID");
        if(h.equals("admin")){
            check(l.password()!=null && passwords.matches(l.password(),adminHash),"Invalid password");
            challenge(session,h,"admin@orbit.test");
        }else{
            var rows=db.queryForList("SELECT pass_hash,email FROM wallet WHERE handle=?",h);
            check(!rows.isEmpty(),"Invalid account");
            var u=rows.getFirst();
            if(u.get("pass_hash")==null){
                access.sign(h,response);return Map.of("otp",false);
            }
            check(l.password()!=null && passwords.matches(l.password(),(String)u.get("pass_hash")),"Invalid password");
            challenge(session,h,(String)u.get("email"));
        }
        return Map.of("otp",true);
    }
    @PostMapping(value="/otp",consumes="application/json")
    public void verify(@RequestBody Code code,HttpSession session,HttpServletResponse response)throws Exception{
        synchronized(session){
            Challenge c=(Challenge)session.getAttribute("challenge");
            session.removeAttribute("challenge");
            check(c!=null && c.expires()>System.currentTimeMillis() && c.attempts()>0,"Expired");
            if(!c.code().equals(code.code())){
                session.setAttribute("challenge",new Challenge(c.handle(),c.code(),c.expires(),c.attempts()-1));
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
            }
            access.sign(c.handle(),response);
        }
    }
    @PostMapping(value="/logout",consumes="application/json")
    public void logout(HttpSession s,HttpServletResponse response){s.invalidate();access.cookie(response,"",0);}

    @GetMapping("/state")
    @Transactional(readOnly=true)
    public Map<String,Object> state(){
        String id=Access.current();
        if(id.equals("admin"))return Map.of("admin",true,
            "people",db.queryForList("SELECT handle,display_name AS name,paise,frozen FROM wallet ORDER BY handle"),
            "history",db.queryForList("SELECT * FROM payment ORDER BY created DESC"),
            "audit",db.queryForList("SELECT * FROM audit_event ORDER BY event_id DESC LIMIT 100"));
        return Map.of("admin",false,
            "me",db.queryForMap("SELECT handle,display_name AS name,paise,frozen FROM wallet WHERE handle=?",id),
            "people",db.queryForList("SELECT handle,display_name AS name FROM wallet ORDER BY handle"),
            "history",db.queryForList("SELECT * FROM payment WHERE sender=? OR (recipient=? AND held=0) ORDER BY created DESC",id,id));
    }
    @PostMapping(value="/ask",consumes="application/json")
    public Object ask(@RequestBody Map<String,String> data){
        Access.customer();
        return intelligence.post().uri("/intent").body(data).retrieve().body(Object.class);
    }
    @GetMapping("/analytics")
    public Object analytics(){
        boolean admin=Access.current().equals("admin");
        var activity=admin?db.queryForList("SELECT sender,paise,posted FROM payment WHERE held=0"):
            db.queryForList("SELECT sender,paise,posted FROM payment WHERE held=0 AND sender=?",Access.current());
        return intelligence.post().uri("/analytics").body(Map.of("records",activity,"admin",admin)).retrieve().body(Object.class);
    }
    private void audit(String action,String target){
        db.update("INSERT INTO audit_event(action_name,target_id,event_ms) VALUES(?,?,?)",action,target,System.currentTimeMillis());
        events.refresh();
    }
    public record Action(String id,String action){}
    @PostMapping(value="/manage",consumes="application/json")
    @Transactional
    public void manage(@RequestBody Action a){
        Access.admin();
        String action=a.action();
        if(Set.of("freeze","unfreeze").contains(action)){
            check(db.update("UPDATE wallet SET frozen=? WHERE handle=?",action.equals("freeze"),a.id())==1,"Unknown account");
        }else{
            check(Set.of("approve","reject").contains(action),"Unknown action");
            var rows=db.queryForList("SELECT * FROM payment WHERE ref=? AND decision='pending' FOR UPDATE",a.id());
            if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.CONFLICT);
            var t=rows.getFirst();
            long now=System.currentTimeMillis();
            if(action.equals("approve")){
                String from=(String)t.get("sender"),to=(String)t.get("recipient");
                long n=((Number)t.get("paise")).longValue();
                lock(from,to);
                move(from,to,n);
                db.update("UPDATE payment SET decision='approved',held=0,reviewed=?,posted=? WHERE ref=?",now,now,a.id());
            }else db.update("UPDATE payment SET decision='rejected',reviewed=? WHERE ref=?",now,a.id());
        }
        audit(action,a.id());
    }
    private void lock(String sender,String recipient){
        var wallets=db.queryForList("SELECT handle FROM wallet WHERE handle IN (?,?) AND frozen=0 ORDER BY handle FOR UPDATE",
            sender,recipient);
        if(wallets.size()!=2)throw new ResponseStatusException(HttpStatus.LOCKED);
    }
    private void move(String sender,String recipient,long n){
        check(db.update("UPDATE wallet SET paise=paise-? WHERE handle=? AND paise>=?",n,sender,n)==1,"Insufficient balance");
        db.update("UPDATE wallet SET paise=paise+? WHERE handle=?",n,recipient);
    }
    @PostMapping(value="/pay", consumes="application/json")
    @Transactional
    public Map<String,Object> pay(@RequestBody Transfer t, HttpSession session) {
        String sender=Access.customer();
        check(sender.equals(t.from()),"Account changed");
        check(t.recipient()!=null && t.recipient().matches("[a-z][a-z0-9]{2,19}") &&
            !sender.equals(t.recipient()),"Invalid recipient");
        check(t.paise()>=100 && t.paise()<=10000000 && t.memo()!=null && t.memo().length()<=80,"Invalid payment");
        check(t.ref()!=null && t.ref().matches("[a-f0-9-]{36}"),"Invalid reference");
        lock(sender,t.recipient());
        var prior=db.queryForList("SELECT * FROM payment WHERE ref=? FOR UPDATE",t.ref());
        if (!prior.isEmpty()) {
            var p=prior.getFirst();
            check(sender.equals(p.get("sender")) && t.recipient().equals(p.get("recipient")) &&
                t.paise()==((Number)p.get("paise")).longValue() && t.memo().equals(p.get("memo")),"Reference conflict");
            return p;
        }
        long balance=db.queryForObject("SELECT paise FROM wallet WHERE handle=?",Long.class,sender);
        check(balance>=t.paise(),"Insufficient funds");
        long now=System.currentTimeMillis();
        long count=db.queryForObject("SELECT COUNT(*) FROM payment WHERE sender=? AND created>?",
            Long.class,sender,now-3600000L);
        var risk=forest.predict(t.paise()/100.0,LocalTime.now().getHour(),count);
        if(risk==null || !(risk.get("suspicious") instanceof Boolean held) ||
           !(risk.get("riskScore") instanceof Number score) || !(score.doubleValue()>=0 && score.doubleValue()<=100))
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);

        if(!held)move(sender,t.recipient(),t.paise());
        String details;
        try{details=new ObjectMapper().writeValueAsString(risk);}
        catch(Exception e){throw new IllegalStateException(e);}
        db.update("INSERT INTO payment(ref,sender,recipient,paise,memo,score,held,created,decision,evidence,posted) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
            t.ref(),sender,t.recipient(),t.paise(),t.memo(),score.doubleValue(),held,now,held?"pending":"sent",details,held?null:now);
        events.refresh();
        return db.queryForMap("SELECT * FROM payment WHERE ref=?",t.ref());
    }
}
