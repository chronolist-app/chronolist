package com.magu1436.chronolist.login.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.magu1436.chronolist.login.LoginUser;

/**
 * 認証中の本人情報を設定画面へ提供するコントローラー。
 * @author magu1436
 */
@RestController
public class MeController {

    /**
     * 認証中の本人のログインIDを返す。認証と未認証時の応答は共通のSecurity設定に任せる。
     * @param loginUser 認証済みの本人
     * @return ログインIDのみを含み、キャッシュ保存を禁止した応答
     * @author magu1436
     */
    @GetMapping("/api/me")
    public ResponseEntity<MeResponse> me(@AuthenticationPrincipal LoginUser loginUser) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new MeResponse(loginUser.getUsername()));
    }

    /**
     * 本人情報APIのレスポンス。
     * @param loginId 本人のログインID
     * @author magu1436
     */
    public record MeResponse(String loginId) {
    }
}
