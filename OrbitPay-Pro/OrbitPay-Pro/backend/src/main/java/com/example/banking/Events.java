package com.example.banking;

import java.util.concurrent.ConcurrentHashMap;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.*;
import org.springframework.web.socket.config.annotation.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.transaction.support.*;

@Configuration
@EnableWebSocket
public class Events extends TextWebSocketHandler implements WebSocketConfigurer {
    private final ConcurrentHashMap<String,WebSocketSession> clients=new ConcurrentHashMap<>();
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry){registry.addHandler(this,"/updates");}
    public void afterConnectionEstablished(WebSocketSession s){clients.put(s.getId(),s);}
    public void afterConnectionClosed(WebSocketSession s,CloseStatus c){clients.remove(s.getId());}
    void refresh(){
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){
            public void afterCommit(){
                clients.forEach((id,s)->{
                    try{synchronized(s){if(s.isOpen())s.sendMessage(new TextMessage("refresh"));}}
                    catch(Exception ex){clients.remove(id);}
                });
            }
        });
    }
}
