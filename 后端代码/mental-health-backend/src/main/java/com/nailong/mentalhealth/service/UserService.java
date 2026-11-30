package com.nailong.mentalhealth.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.nailong.mentalhealth.common.BizException;
import com.nailong.mentalhealth.common.PageResult;
import com.nailong.mentalhealth.common.Query;
import com.nailong.mentalhealth.common.TokenStore;
import com.nailong.mentalhealth.entity.User;
import com.nailong.mentalhealth.mapper.UserMapper;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class UserService {

    private static final BCryptPasswordEncoder ENCODER = new BCryptPasswordEncoder();

    /** 账号状态：0 禁用，1 正常 */
    private static final int STATUS_DISABLED = 0;
    private static final int STATUS_NORMAL = 1;
    /** 注册时申请管理员：审核期间不允许登录，通过后 user_type 升为 2 */
    private static final int STATUS_PENDING = 2;

    private final UserMapper userMapper;
    private final TokenStore tokenStore;

    public UserService(UserMapper userMapper, TokenStore tokenStore) {
        this.userMapper = userMapper;
        this.tokenStore = tokenStore;
    }

    public Map<String, Object> login(String username, String password) {
        if (isBlank(username) || isBlank(password)) {
            throw new BizException("用户名和密码不能为空");
        }
        User user = userMapper.selectOne(new LambdaQueryWrapper<User>().eq(User::getUsername, username));
        if (user == null || !matches(password, user.getPassword())) {
            throw new BizException("用户名或密码错误");
        }
        if (Integer.valueOf(STATUS_PENDING).equals(user.getStatus())) {
            throw new BizException("管理员申请正在审核中，通过后即可登录");
        }
        if (Integer.valueOf(STATUS_DISABLED).equals(user.getStatus())) {
            throw new BizException("账号已被禁用，请联系管理员");
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("token", tokenStore.issue(user.getId()));
        result.put("userinfo", profile(user));
        return result;
    }

    public Map<String, Object> register(Map<String, Object> body) {
        String username = str(body.get("username"));
        String password = str(body.get("password"));
        String email = str(body.get("email"));
        String phone = str(body.get("phone"));
        String nickname = str(body.get("nickname"));

        if (isBlank(username) || isBlank(password)) {
            throw new BizException("用户名和密码不能为空");
        }
        if (username.length() < 3 || username.length() > 20) {
            throw new BizException("用户名长度需为 3-20 个字符");
        }
        if (password.length() < 6) {
            throw new BizException("密码长度不能少于 6 位");
        }
        if (userMapper.selectCount(new LambdaQueryWrapper<User>().eq(User::getUsername, username)) > 0) {
            throw new BizException("用户名已存在");
        }
        // email / phone 在库里是 UNIQUE，但 NULL 不参与唯一性约束
        if (!isBlank(email)
                && userMapper.selectCount(new LambdaQueryWrapper<User>().eq(User::getEmail, email)) > 0) {
            throw new BizException("邮箱已被注册");
        }
        if (!isBlank(phone)
                && userMapper.selectCount(new LambdaQueryWrapper<User>().eq(User::getPhone, phone)) > 0) {
            throw new BizException("手机号已被注册");
        }

        User user = new User();
        user.setUsername(username);
        user.setPassword(ENCODER.encode(password));
        user.setEmail(email);
        user.setPhone(phone);
        user.setNickname(isBlank(nickname) ? username : nickname);
        user.setGender(0);
        // 角色不接受前端直接指定：申请管理员也只是「待审核」，由管理员审批后再升级
        user.setUserType(1);
        user.setStatus(Boolean.TRUE.equals(body.get("applyAdmin"))
                || "true".equalsIgnoreCase(String.valueOf(body.get("applyAdmin")))
                ? STATUS_PENDING
                : STATUS_NORMAL);
        userMapper.insert(user);

        Map<String, Object> result = new LinkedHashMap<>();
        // 待审核账号先不给 token，避免申请没通过就能用功能
        if (STATUS_NORMAL == user.getStatus()) {
            result.put("token", tokenStore.issue(user.getId()));
        }
        result.put("userinfo", profile(userMapper.selectById(user.getId())));
        return result;
    }

    public Map<String, Object> profileById(Long userId) {
        User user = userMapper.selectById(userId);
        if (user == null) {
            throw new BizException("用户不存在");
        }
        return profile(user);
    }

    public PageResult<Map<String, Object>> page(Query query) {
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        String username = query.str("username");
        if (username != null) {
            wrapper.like(User::getUsername, username);
        }
        if (query.intVal("userType") != null) {
            wrapper.eq(User::getUserType, query.intVal("userType"));
        }
        if (query.intVal("status") != null) {
            wrapper.eq(User::getStatus, query.intVal("status"));
        }
        wrapper.orderByAsc(User::getId);

        IPage<User> page = userMapper.selectPage(new Page<>(query.currentPage(), query.size()), wrapper);
        List<Map<String, Object>> records = page.getRecords().stream()
                .map(this::profile)
                .collect(Collectors.toList());
        return PageResult.of(page, records);
    }

    public Map<String, Object> changeStatus(Long id, Integer status) {
        User user = userMapper.selectById(id);
        if (user == null) {
            throw new BizException("用户不存在");
        }
        // 管理员被禁用会把后台锁死，直接拦掉
        if (Integer.valueOf(2).equals(user.getUserType())) {
            throw new BizException("管理员账号不能被禁用");
        }
        user.setStatus(Integer.valueOf(1).equals(status) ? STATUS_NORMAL : STATUS_DISABLED);
        userMapper.updateById(user);
        return profile(userMapper.selectById(id));
    }

    /**
     * 管理员审核「申请管理员」的账号。
     * 通过：升级为管理员并恢复登录；拒绝：不改角色，账号置为禁用（可由管理端再启用为普通用户）。
     */
    public Map<String, Object> audit(Long id, Boolean pass) {
        User user = userMapper.selectById(id);
        if (user == null) {
            throw new BizException("用户不存在");
        }
        if (!Integer.valueOf(STATUS_PENDING).equals(user.getStatus())) {
            throw new BizException("该账号不在待审核状态");
        }
        if (Boolean.TRUE.equals(pass)) {
            user.setUserType(2);
            user.setStatus(STATUS_NORMAL);
        } else {
            user.setUserType(1);
            user.setStatus(STATUS_DISABLED);
        }
        userMapper.updateById(user);
        return profile(userMapper.selectById(id));
    }

    /** 对外输出不包含密码 */
    public Map<String, Object> profile(User user) {
        Map<String, Object> vo = new LinkedHashMap<>();
        vo.put("id", user.getId());
        vo.put("username", user.getUsername());
        vo.put("nickname", user.getNickname());
        vo.put("email", user.getEmail());
        vo.put("phone", user.getPhone());
        vo.put("avatar", user.getAvatar());
        vo.put("gender", user.getGender());
        vo.put("birthday", user.getBirthday());
        vo.put("userType", user.getUserType());
        vo.put("status", user.getStatus());
        vo.put("createdAt", user.getCreatedAt());
        return vo;
    }

    private boolean matches(String raw, String encoded) {
        if (encoded == null) {
            return false;
        }
        if (encoded.startsWith("$2a$") || encoded.startsWith("$2b$") || encoded.startsWith("$2y$")) {
            return ENCODER.matches(raw, encoded);
        }
        // 兼容历史明文种子数据，避免老账号登不进来
        return encoded.equals(raw);
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private static String str(Object v) {
        return v == null ? null : String.valueOf(v).trim();
    }
}
