package com.magu1436.chronolist.login;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.json.JsonCompareMode;

import com.magu1436.chronolist.support.ApiIntegrationTest;

/** 認証中の本人情報APIの応答項目と認証・キャッシュ制御を確認する。 */
class MeControllerTests extends ApiIntegrationTest {

    /** 一般・管理者ともCSRFトークンなしで本人のログインIDだけを取得できる。 */
    @ParameterizedTest
    @CsvSource({"GENERAL,general-user", "ADMIN,admin-user"})
    void authenticatedUserReceivesOnlyOwnLoginId(String role, String loginId) throws Exception {
        LoginUser principal = new LoginUser(loginUser.getId(), loginId, "unused-test-password",
                List.of(new SimpleGrantedAuthority("ROLE_" + role)));

        mockMvc.perform(get("/api/me").with(user(principal)).accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(content().json(objectMapper.writeValueAsString(Map.of("loginId", loginId)),
                        JsonCompareMode.STRICT))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")));
    }

    /** Cookieを持たないリクエストは共通の未認証応答を返す。 */
    @Test
    void unauthenticatedRequestReturns401() throws Exception {
        mockMvc.perform(get("/api/me").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(content().json(objectMapper.writeValueAsString(Map.of("code", "UNAUTHENTICATED")),
                        JsonCompareMode.STRICT))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")));
    }
}
