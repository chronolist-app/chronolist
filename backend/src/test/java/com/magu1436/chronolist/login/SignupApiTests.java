package com.magu1436.chronolist.login;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.magu1436.chronolist.support.ApiIntegrationTest;

/** 新規登録APIのパスワード境界値と保存結果を検証する。 */
class SignupApiTests extends ApiIntegrationTest {

    @Autowired
    private PasswordEncoder passwordEncoder;

    /** 許容境界のパスワードで匿名登録でき、ハッシュが保存される。 */
    @ParameterizedTest
    @ValueSource(ints = {8, 64})
    void acceptsPasswordAtAllowedBoundaries(int length) throws Exception {
        String password = "A1" + "a".repeat(length - 2);
        mockMvc.perform(post("/api/signup").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsBytes(Map.of("loginId", "boundaryuser", "password", password))))
                .andExpect(status().isOk());
        String stored = jdbcTemplate.queryForObject("SELECT password FROM users WHERE login_id = ?",
                String.class, "boundaryuser");
        assertTrue(passwordEncoder.matches(password, stored));
    }

    /** 許容範囲外の入力ではエラーとなりユーザーを保存しない。 */
    @ParameterizedTest
    @ValueSource(ints = {7, 65})
    void rejectsPasswordOutsideAllowedBoundaries(int length) throws Exception {
        mockMvc.perform(post("/api/signup").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsBytes(Map.of("loginId", "boundaryuser",
                        "password", "A1" + "a".repeat(length - 2)))))
                .andExpect(status().isBadRequest());
        assertEquals(0, jdbcTemplate.queryForObject("SELECT COUNT(*) FROM users WHERE login_id = ?",
                Integer.class, "boundaryuser"));
    }
}
